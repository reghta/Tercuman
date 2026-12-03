export interface Env {
  TERJUMA: KVNamespace;
  OPENROUTER_API_KEY: string;
  /** Translations allowed per visitor (IP or email sender) per day. */
  DAILY_LIMIT?: string;
  PUBLIC_BASE_URL?: string;
  OPENROUTER_MODEL?: string;
  /** Only for local testing against a stub API. */
  OPENROUTER_BASE_URL?: string;
}

export interface Translation {
  id: string;
  /** Lets the creator delete it; never shown on the shared page. */
  deleteToken?: string;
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
