import PostalMime from "postal-mime";
import { Env, Source, UserError } from "./types";
import { asSingleUrl, fetchArticle, htmlToText } from "./extract";
import { translateAndStore, withinDailyLimit } from "./store";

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
  let subject: string;
  let text: string;
  try {
    if (!(await withinDailyLimit(env, message.from))) {
      throw new UserError("You have reached today's limit for translations. Try again tomorrow.");
    }
    const record = await translateAndStore(env, await sourceFromEmail(message));
    const base = (env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
    subject = `Terjuma: ${record.title}`;
    text = `The Turkish translation is ready:\n\n${base}/s/${record.id}\n\nShare this link with your family. It shows the key points and the full translation.`;
  } catch (err) {
    console.error("email translation failed", err);
    subject = "Terjuma: translation failed";
    text = err instanceof UserError ? err.message : "Something went wrong while translating this email. Check the Worker logs.";
  }

  try {
    await message.reply({ from: { name: "Terjuma", email: message.to }, subject, text });
  } catch (err) {
    console.error("could not send the reply email", err);
  }
}
