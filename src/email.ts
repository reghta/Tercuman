import PostalMime from "postal-mime";
import { Env, Source, UserError } from "./types";
import { asSingleUrl, fetchArticle, htmlToText } from "./extract";
import { translateAndStore } from "./store";

function allowedSenders(env: Env): string[] {
  return (env.ALLOWED_SENDERS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function sourceFromEmail(message: ForwardableEmailMessage): Promise<Source> {
  const parsed = await PostalMime.parse(message.raw);
  const subject = (parsed.subject ?? "").replace(/^\s*((fwd?|fw|re|ilt|ynt)\s*:\s*)+/i, "").trim();
  let body = (parsed.text ?? "").trim();
  if (!body && parsed.html) body = (await htmlToText(parsed.html)).text;
  if (!body) throw new UserError("The email had no readable text.");

  // An email containing nothing but a link means "translate that page".
  const url = asSingleUrl(body);
  if (url) return fetchArticle(url);
  return { text: body, title: subject || undefined, origin: "email" };
}

export async function handleEmail(message: ForwardableEmailMessage, env: Env): Promise<void> {
  if (!allowedSenders(env).includes(message.from.toLowerCase())) {
    message.setReject("This address does not accept mail from this sender.");
    return;
  }

  let subject: string;
  let text: string;
  try {
    const record = await translateAndStore(env, await sourceFromEmail(message));
    const base = (env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
    subject = `Tercüman: ${record.title}`;
    text = `The Turkish translation is ready:\n\n${base}/s/${record.id}\n\nShare this link with your family. It shows the key points and the full translation.`;
  } catch (err) {
    console.error("email translation failed", err);
    subject = "Tercüman: translation failed";
    text = err instanceof UserError ? err.message : "Something went wrong while translating this email. Check the Worker logs.";
  }

  try {
    await message.reply({ from: { name: "Tercüman", email: message.to }, subject, text });
  } catch (err) {
    // The translation is still saved and listed on the web page.
    console.error("could not send the reply email", err);
  }
}
