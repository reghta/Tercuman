import { Env, Source, UserError } from "./types";
import { asSingleUrl, fetchArticle } from "./extract";
import { deleteTranslation, getTranslation, listRecent, translateAndStore } from "./store";
import { homePage, notFoundPage, sharePage } from "./pages";
import { handleEmail } from "./email";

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

async function sha256(s: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
}

async function authorized(request: Request, env: Env): Promise<boolean> {
  if (!env.ACCESS_KEY) return false;
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  // Hashing gives equal-length inputs for the constant-time comparison.
  const [a, b] = await Promise.all([sha256(given), sha256(env.ACCESS_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Streams progress as one JSON object per line so long translations keep the connection alive. */
function translateStream(env: Env, ctx: ExecutionContext, input: string): Response {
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
      const record = await translateAndStore(env, source);
      await send({ done: true, id: record.id, title: record.title });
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
      if (!record) return html(notFoundPage(), 404);
      return html(sharePage(record), 200, { "cache-control": "private, max-age=60" });
    }

    if (pathname === "/" && (method === "GET" || method === "HEAD")) {
      return html(homePage(), 200, { "cache-control": "no-cache" });
    }
    if (pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
    }

    if (pathname.startsWith("/api/")) {
      if (!(await authorized(request, env))) return json({ error: "Unauthorized" }, 401);

      if (pathname === "/api/list" && method === "GET") {
        return json({ items: await listRecent(env) });
      }
      if (pathname === "/api/translate" && method === "POST") {
        const body = (await request.json().catch(() => null)) as { input?: unknown } | null;
        const input = typeof body?.input === "string" ? body.input.trim() : "";
        if (!input) return json({ error: "Nothing to translate." }, 400);
        return translateStream(env, ctx, input);
      }
      const item = pathname.match(/^\/api\/t\/([A-Za-z0-9_-]{16,40})$/);
      if (item && method === "DELETE") {
        return (await deleteTranslation(env, item[1])) ? json({ ok: true }) : json({ error: "Not found" }, 404);
      }
      return json({ error: "Not found" }, 404);
    }

    return html(notFoundPage(), 404);
  },

  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    await handleEmail(message, env);
  },
} satisfies ExportedHandler<Env>;
