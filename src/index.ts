import { Env, Source, UserError } from "./types";
import { asSingleUrl, fetchArticle } from "./extract";
import { deleteTranslation, getTranslation, translateAndStore, withinDailyLimit } from "./store";
import { homePage, notFoundPage, sharePage } from "./pages";
import { handleEmail } from "./email";
import { Language, defaultLanguage, findLanguage } from "./langs";

const HTML_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const html = (body: string, status = 200, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { ...HTML_HEADERS, ...extra } });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/** Streams progress as one JSON object per line so long translations keep the connection alive. */
function translateStream(env: Env, ctx: ExecutionContext, input: string, lang: Language): Response {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const send = (obj: unknown) => writer.write(encoder.encode(JSON.stringify(obj) + "\n")).catch(() => {});

  const work = (async () => {
    const keepAlive = setInterval(() => void writer.write(encoder.encode("\n")).catch(() => {}), 10_000);
    try {
      let source: Source;
      const url = asSingleUrl(input);
      if (url) {
        await send({ status: "fetching" });
        source = await fetchArticle(url);
      } else {
        source = { text: input, origin: "text" };
      }
      await send({ status: "translating" });
      const record = await translateAndStore(env, source, lang);
      await send({ done: true, id: record.id, title: record.title, createdAt: record.createdAt, deleteToken: record.deleteToken });
    } catch (err) {
      if (!(err instanceof UserError)) console.error("translation failed", err);
      await send({ error: err instanceof UserError ? err.message : "Something went wrong. Check the Worker logs." });
    } finally {
      clearInterval(keepAlive);
      await writer.close().catch(() => {});
    }
  })();
  ctx.waitUntil(work);

  return new Response(readable, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    const method = request.method;

    const share = pathname.match(/^\/s\/([A-Za-z0-9_-]{16,40})$/);
    if (share && (method === "GET" || method === "HEAD")) {
      const record = await getTranslation(env, share[1]);
      if (!record) return html(notFoundPage(defaultLanguage(env)), 404);
      return html(sharePage(record, findLanguage(record.lang) ?? findLanguage("tr")!), 200, { "cache-control": "private, max-age=60" });
    }

    if (pathname === "/" && (method === "GET" || method === "HEAD")) {
      return html(homePage(defaultLanguage(env)), 200, { "cache-control": "no-cache" });
    }
    if (pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
    }

    if (pathname === "/api/translate" && method === "POST") {
      // Requiring JSON keeps other websites from submitting on a visitor's behalf.
      if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "Expected JSON." }, 415);
      const body = (await request.json().catch(() => null)) as { input?: unknown; lang?: unknown } | null;
      const input = typeof body?.input === "string" ? body.input.trim() : "";
      if (!input) return json({ error: "Nothing to translate." }, 400);
      const lang = body?.lang === undefined ? defaultLanguage(env) : findLanguage(body.lang);
      if (!lang) return json({ error: "That language is not supported." }, 400);
      const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
      if (!(await withinDailyLimit(env, ip))) {
        return json({ error: "You have reached today's limit for translations. Try again tomorrow." }, 429);
      }
      return translateStream(env, ctx, input, lang);
    }
    const item = pathname.match(/^\/api\/t\/([A-Za-z0-9_-]{16,40})$/);
    if (item && method === "DELETE") {
      const token = request.headers.get("x-delete-token") ?? "";
      return (await deleteTranslation(env, item[1], token)) ? json({ ok: true }) : json({ error: "Not found" }, 404);
    }
    if (pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);

    return html(notFoundPage(defaultLanguage(env)), 404);
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    await handleEmail(message, env);
  },
} satisfies ExportedHandler<Env>;
