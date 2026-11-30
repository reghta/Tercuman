import { Env, Source, Translation } from "./types";
import { translate } from "./translate";

const MAX_TS = 9_999_999_999_999;

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Index keys sort newest first, so listing needs no sorting.
const indexKey = (t: { id: string; createdAt: string }) =>
  `i:${String(MAX_TS - Date.parse(t.createdAt)).padStart(13, "0")}:${t.id}`;

export async function translateAndStore(env: Env, source: Source): Promise<Translation> {
  const result = await translate(env, source);
  const record: Translation = {
    id: newId(),
    title: result.title,
    keyPoints: result.keyPoints,
    full: result.full,
    sourceUrl: source.sourceUrl,
    origin: source.origin,
    createdAt: new Date().toISOString(),
  };
  await env.TERCUMAN.put(`t:${record.id}`, JSON.stringify(record));
  await env.TERCUMAN.put(indexKey(record), "", {
    metadata: { id: record.id, title: record.title.slice(0, 200), createdAt: record.createdAt, origin: record.origin },
  });
  return record;
}

export function getTranslation(env: Env, id: string): Promise<Translation | null> {
  return env.TERCUMAN.get<Translation>(`t:${id}`, "json");
}

export async function listRecent(env: Env, limit = 30) {
  const list = await env.TERCUMAN.list<{ id: string; title: string; createdAt: string; origin: string }>({ prefix: "i:", limit });
  return list.keys.map((k) => k.metadata).filter((m) => !!m);
}

export async function deleteTranslation(env: Env, id: string): Promise<boolean> {
  const record = await getTranslation(env, id);
  if (!record) return false;
  await env.TERCUMAN.delete(`t:${id}`);
  await env.TERCUMAN.delete(indexKey(record));
  return true;
}
