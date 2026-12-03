import { Env, Source, Translation } from "./types";
import { translate } from "./translate";
import { Language } from "./langs";

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(s: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
}

export async function translateAndStore(env: Env, source: Source, lang: Language): Promise<Translation> {
  const result = await translate(env, source, lang);
  const record: Translation = {
    id: randomToken(),
    deleteToken: randomToken(),
    lang: lang.code,
    title: result.title,
    keyPoints: result.keyPoints,
    full: result.full,
    sourceUrl: source.sourceUrl,
    origin: source.origin,
    createdAt: new Date().toISOString(),
  };
  await env.TERJUMA.put(`t:${record.id}`, JSON.stringify(record));
  return record;
}

export function getTranslation(env: Env, id: string): Promise<Translation | null> {
  return env.TERJUMA.get<Translation>(`t:${id}`, "json");
}

/** Deletes a translation if the caller holds the token issued when it was created. */
export async function deleteTranslation(env: Env, id: string, token: string): Promise<boolean> {
  const record = await getTranslation(env, id);
  if (!record?.deleteToken) return false;
  // Hashing gives equal-length inputs for the constant-time comparison.
  const [a, b] = await Promise.all([sha256(token), sha256(record.deleteToken)]);
  if (!crypto.subtle.timingSafeEqual(a, b)) return false;
  await env.TERJUMA.delete(`t:${id}`);
  return true;
}

/**
 * Counts one use against a per-day allowance for `who` (an IP address or an
 * email sender). KV is eventually consistent, so the cap is approximate.
 */
export async function withinDailyLimit(env: Env, who: string): Promise<boolean> {
  const limit = Number(env.DAILY_LIMIT) || 20;
  const key = `r:${new Date().toISOString().slice(0, 10)}:${who.toLowerCase()}`;
  const used = Number(await env.TERJUMA.get(key)) || 0;
  if (used >= limit) return false;
  await env.TERJUMA.put(key, String(used + 1), { expirationTtl: 2 * 24 * 60 * 60 });
  return true;
}
