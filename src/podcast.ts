import { Env, Source, UserError } from "./types";
import { decodeEntities, fetchPage, htmlToText } from "./extract";
import { apiError } from "./translate";

// Audio is sent for transcription in pieces of this size, fetched with Range requests.
const CHUNK = 10 * 1024 * 1024;
// 15 pieces keep a request under the Workers free plan's 50-subrequest limit.
const MAX_CHUNKS = 15;
// Largest file accepted from a server that does not support Range requests.
const WHOLE_LIMIT = 24 * 1024 * 1024;
// Below this much page text, a page with an audio file is treated as a podcast episode.
const SHOW_NOTES_CHARS = 6000;

const PODCAST_HOSTS =
  /(^|\.)(overcast\.fm|pca\.st|pocketcasts\.com|castro\.fm|podbean\.com|buzzsprout\.com|simplecast\.com|transistor\.fm|libsyn\.com|acast\.com|megaphone\.fm|art19\.com|spreaker\.com|captivate\.fm|omny\.fm|podcastaddict\.com|castbox\.fm|player\.fm)$/i;

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export type Progress = (update: { status: "fetching" | "transcribing"; part?: number; parts?: number }) => void | Promise<void>;

interface Episode {
  audioUrl: string;
  title?: string;
}

/** Turns a link into text: an article's text, or the transcript of a podcast episode. */
export async function fetchLink(env: Env, url: string, progress: Progress = () => {}): Promise<Source> {
  await progress({ status: "fetching" });
  const u = new URL(url);
  if (/(^|\.)spotify\.com$/i.test(u.hostname)) {
    throw new UserError("Spotify does not make episode audio available. Send the episode's Apple Podcasts link, its page on the podcast's own site, or the RSS feed instead.");
  }
  if (/(^|\.)podcasts\.apple\.com$/i.test(u.hostname)) {
    return transcribeEpisode(env, await appleEpisode(u), url, progress);
  }

  const response = await fetchPage(url);
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  if (type.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(u.pathname)) {
    await response.body?.cancel();
    return transcribeEpisode(env, { audioUrl: response.url || url }, url, progress);
  }
  if (/\b(rss|atom|xml)\b/.test(type)) {
    const episode = episodeFromFeed(await readPrefix(response, 3_000_000), response.url || url);
    if (!episode) throw new UserError("That feed has no episode with an audio file.");
    return transcribeEpisode(env, episode, url, progress);
  }
  if (type.startsWith("text/plain")) {
    return { text: (await response.text()).trim(), sourceUrl: url, origin: "link" };
  }
  if (!type.includes("html")) {
    throw new UserError(`That link is not a web page or an audio file (${type || "unknown type"}). Paste the text instead.`);
  }

  const { title, text, audio } = await htmlToText(response);
  if (audio && (text.length < SHOW_NOTES_CHARS || PODCAST_HOSTS.test(u.hostname))) {
    let audioUrl: string | null = null;
    try {
      audioUrl = new URL(audio, response.url || url).toString();
    } catch {
      /* unusable address; fall through to the page text */
    }
    if (audioUrl && /^https?:/i.test(audioUrl)) {
      return transcribeEpisode(env, { audioUrl, title: title || undefined }, url, progress);
    }
  }
  if (text.length < 200) {
    throw new UserError("Could not find readable text on that page (it may need a login or JavaScript). Open the page yourself and paste its text instead.");
  }
  return { text, title: title || undefined, sourceUrl: url, origin: "link" };
}

async function transcribeEpisode(env: Env, episode: Episode, sourceUrl: string, progress: Progress): Promise<Source> {
  const text = await transcribe(env, episode.audioUrl, progress);
  return { text, title: episode.title, sourceUrl, origin: "link", transcript: true };
}

/** Finds the audio file behind an Apple Podcasts link using Apple's public lookup service. */
async function appleEpisode(u: URL): Promise<Episode> {
  const show = /\/id(\d+)/.exec(u.pathname)?.[1];
  if (!show) throw new UserError("That Apple Podcasts link does not point to a podcast.");
  const wanted = u.searchParams.get("i");
  const country = /^\/([a-z]{2})\//i.exec(u.pathname)?.[1];
  const lookup = `https://itunes.apple.com/lookup?id=${show}&entity=podcastEpisode&limit=200${country ? `&country=${country}` : ""}`;
  let data: { results?: Array<{ kind?: string; trackId?: number; trackName?: string; episodeUrl?: string }> };
  try {
    const r = await fetch(lookup, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(String(r.status));
    data = await r.json();
  } catch {
    throw new UserError("Could not look that podcast up at Apple. Try again, or send the episode's audio link.");
  }
  const episodes = (data.results ?? []).filter((e) => e.kind === "podcast-episode" && e.episodeUrl);
  const episode = wanted ? episodes.find((e) => String(e.trackId) === wanted) : episodes[0];
  if (!episode) {
    throw new UserError(
      wanted
        ? "Could not find that episode: only a podcast's 200 most recent episodes can be looked up. Send the episode's audio link instead."
        : "That podcast has no episodes with audio.",
    );
  }
  return { audioUrl: episode.episodeUrl!, title: episode.trackName };
}

/** Takes the newest episode (the first item) from a podcast RSS feed. */
export function episodeFromFeed(xml: string, base: string): Episode | null {
  for (const match of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const item = match[0];
    const enclosure = /<enclosure\b[^>]*?\burl\s*=\s*["']([^"']+)["']/i.exec(item)?.[1];
    if (!enclosure) continue;
    const rawTitle = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(item)?.[1] ?? "";
    const title = decodeEntities(rawTitle.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).trim();
    try {
      return { audioUrl: new URL(decodeEntities(enclosure), base).toString(), title: title || undefined };
    } catch {
      continue;
    }
  }
  return null;
}

async function readPrefix(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let out = "";
  let read = 0;
  while (read < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.byteLength;
    out += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return out;
}

function fetchRange(url: string, start: number, end: number): Promise<Response> {
  return fetch(url, {
    redirect: "follow",
    headers: { range: `bytes=${start}-${end}`, "user-agent": BROWSER_UA, accept: "*/*" },
    signal: AbortSignal.timeout(90_000),
  });
}

/**
 * Offset of the first MP3 frame in `b`, so a piece cut at an arbitrary byte
 * starts on a frame boundary. Returns 0 when no frame is found.
 */
export function mp3FrameOffset(b: Uint8Array): number {
  const frameLength = (i: number): number => {
    if (i + 4 > b.length || b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return 0;
    const version = (b[i + 1] >> 3) & 3; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const layer = (b[i + 1] >> 1) & 3; // 1 = Layer III
    const bitrateIndex = b[i + 2] >> 4;
    const rateIndex = (b[i + 2] >> 2) & 3;
    if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return 0;
    const v1 = version === 3;
    const kbps = (v1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[bitrateIndex];
    const hz = [44100, 48000, 32000][rateIndex] >> (v1 ? 0 : version === 2 ? 1 : 2);
    const padding = (b[i + 2] >> 1) & 1;
    return Math.floor(((v1 ? 144 : 72) * kbps * 1000) / hz) + padding;
  };
  const limit = Math.min(b.length - 4, 256 * 1024);
  for (let i = 0; i < limit; i++) {
    const length = frameLength(i);
    // Two frames in a row rule out a chance match inside audio data.
    if (length && frameLength(i + length)) return i;
  }
  return 0;
}

function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const MIME: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", aac: "audio/aac" };

interface SttConfig {
  url: string;
  key: string;
  model: string;
  /** Set once the service has refused a file upload, so later pieces go as JSON straight away. */
  json?: boolean;
}

async function speechToText(config: SttConfig, bytes: Uint8Array, format: string): Promise<string> {
  const send = (asJson: boolean) => {
    if (asJson) {
      return fetch(config.url, {
        method: "POST",
        headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json" },
        body: JSON.stringify({ model: config.model, input_audio: { data: base64(bytes), format } }),
        signal: AbortSignal.timeout(240_000),
      });
    }
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: MIME[format] ?? "application/octet-stream" }), `audio.${format}`);
    form.append("model", config.model);
    return fetch(config.url, { method: "POST", headers: { authorization: `Bearer ${config.key}` }, body: form, signal: AbortSignal.timeout(240_000) });
  };

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await send(config.json === true);
      // A file upload the service cannot read is retried once as JSON.
      if (!config.json && [400, 415, 422].includes(response.status)) {
        const retry = await send(true);
        if (retry.ok) {
          config.json = true;
          response = retry;
        }
      }
    } catch {
      response = null;
    }
    if (response && (response.ok || response.status < 500)) break;
  }
  if (!response) throw new UserError("Could not reach OpenRouter to transcribe the audio. Try again.");
  const raw = await response.text().catch(() => "");
  let parsed: { text?: unknown; error?: { message?: string } } = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    /* not JSON */
  }
  if (!response.ok) throw apiError(response.status, parsed.error?.message ?? raw);
  if (typeof parsed.text !== "string") throw new UserError("The transcription service returned no text.");
  return parsed.text.trim();
}

/** Downloads an audio file piece by piece and returns its transcript. */
async function transcribe(env: Env, audioUrl: string, progress: Progress): Promise<string> {
  if (!env.OPENROUTER_API_KEY) throw new UserError("OPENROUTER_API_KEY is not set on the Worker.");
  const config: SttConfig = {
    url: (env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/+$/, "") + "/audio/transcriptions",
    key: env.OPENROUTER_API_KEY,
    model: env.OPENROUTER_STT_MODEL || "openai/whisper-large-v3-turbo",
  };

  let first: Response;
  try {
    first = await fetchRange(audioUrl, 0, CHUNK - 1);
  } catch {
    throw new UserError("Could not download the episode's audio file.");
  }
  if (!first.ok) throw new UserError(`The episode's audio file could not be downloaded (HTTP ${first.status}).`);
  // Later pieces go straight to the final address, skipping the tracking redirects.
  const finalUrl = first.url || audioUrl;
  const type = (first.headers.get("content-type") ?? "").toLowerCase();

  let total = 0;
  if (first.status === 206) {
    total = Number(/\/(\d+)\s*$/.exec(first.headers.get("content-range") ?? "")?.[1]) || 0;
  } else {
    const length = Number(first.headers.get("content-length")) || 0;
    if (!length || length > WHOLE_LIMIT) {
      await first.body?.cancel();
      throw new UserError("The audio file is too large to transcribe from this host (it does not allow downloading in pieces).");
    }
  }
  const firstBytes = new Uint8Array(await first.arrayBuffer());
  if (first.status !== 206 || !total) {
    if (first.status === 206 && firstBytes.length >= CHUNK) throw new UserError("Could not work out the size of the audio file.");
    total = firstBytes.length;
  }

  const extension = /\.([a-z0-9]{2,4})$/i.exec(new URL(finalUrl).pathname)?.[1]?.toLowerCase() ?? "";
  const looksMp3 = (firstBytes[0] === 0x49 && firstBytes[1] === 0x44 && firstBytes[2] === 0x33) || (firstBytes[0] === 0xff && (firstBytes[1] & 0xe0) === 0xe0);
  const isMp3 = looksMp3 || /mpeg|mp3/.test(type) || extension === "mp3";
  const format = isMp3 ? "mp3" : extension in MIME ? extension : /mp4|m4a|aac/.test(type) ? "m4a" : /wav/.test(type) ? "wav" : /ogg|opus/.test(type) ? "ogg" : /flac/.test(type) ? "flac" : "mp3";

  const parts = Math.ceil(total / CHUNK);
  const megabytes = Math.round(total / 1024 / 1024);
  if (parts > MAX_CHUNKS) {
    throw new UserError(`The episode is too long to transcribe (${megabytes} MB; the limit is ${(MAX_CHUNKS * CHUNK) / 1024 / 1024} MB, roughly two and a half hours).`);
  }
  if (parts > 1 && !isMp3) {
    throw new UserError(`Only MP3 audio can be transcribed when the file is larger than ${CHUNK / 1024 / 1024} MB (this one is ${megabytes} MB of ${format.toUpperCase()}).`);
  }

  const texts = new Array<string>(parts).fill("");
  let finished = 0;
  let next = 0;
  await progress({ status: "transcribing", part: 0, parts });
  const worker = async () => {
    for (;;) {
      const index = next++;
      if (index >= parts) return;
      let bytes = firstBytes;
      if (index > 0) {
        let response: Response;
        try {
          response = await fetchRange(finalUrl, index * CHUNK, Math.min(total, (index + 1) * CHUNK) - 1);
        } catch {
          throw new UserError("The download of the episode's audio was interrupted. Try again.");
        }
        if (response.status !== 206) {
          await response.body?.cancel();
          throw new UserError(`The episode's audio file could not be downloaded (HTTP ${response.status}).`);
        }
        bytes = new Uint8Array(await response.arrayBuffer());
        bytes = bytes.subarray(mp3FrameOffset(bytes));
      }
      texts[index] = await speechToText(config, bytes, format);
      await progress({ status: "transcribing", part: ++finished, parts });
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, parts) }, worker));

  const transcript = texts.filter(Boolean).join(" ").trim();
  if (transcript.length < 50) throw new UserError("No speech was found in the audio.");
  return transcript;
}
