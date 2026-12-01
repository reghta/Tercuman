export interface Env {
  TERCUMAN: KVNamespace;
  OPENROUTER_API_KEY: string;
  ACCESS_KEY: string;
  PUBLIC_BASE_URL?: string;
  OPENROUTER_MODEL?: string;
  /** Only for local testing against a stub API. */
  OPENROUTER_BASE_URL?: string;
}

export interface Translation {
  id: string;
  title: string;
  keyPoints: string;
  full: string;
  sourceUrl?: string;
  origin: "link" | "text" | "email";
  createdAt: string;
}

export interface Source {
  text: string;
  title?: string;
  sourceUrl?: string;
  origin: Translation["origin"];
}

/** An error whose message is safe and useful to show to the owner. */
export class UserError extends Error {}
