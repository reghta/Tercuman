import PostalMime from "postal-mime";
import { Env, Source, UserError } from "./types";
import { asSingleUrl, htmlToText } from "./extract";
import { fetchLink } from "./podcast";
import { translateAndStore, withinDailyLimit } from "./store";
import { defaultLanguage, findLanguage } from "./langs";

async function sourceFromEmail(message: ForwardableEmailMessage, env: Env): Promise<Source> {
  const parsed = await PostalMime.parse(message.raw);
  const subject = (parsed.subject ?? "").replace(/^\s*((fwd?|fw|re|ilt|ynt)\s*:\s*)+/i, "").trim();
  let body = (parsed.text ?? "").trim();
  if (!body && parsed.html) body = (await htmlToText(parsed.html)).text;
  if (!body) throw new UserError("The email had no readable text.");

  // An email containing nothing but a link means "translate that page or episode".
  const url = asSingleUrl(body);
  if (url) return fetchLink(env, url);
  return { text: body, title: subject || undefined, origin: "email" };
}

export async function handleEmail(message: ForwardableEmailMessage, env: Env): Promise<void> {
  let subject: string;
  let text: string;
  try {
    if (!(await withinDailyLimit(env, message.from))) {
      throw new UserError("You have reached today's limit for translations. Try again tomorrow.");
    }
    // The address picks the language: es@… is Spanish, anything else the default.
    const lang = findLanguage(message.to.split("@")[0]) ?? defaultLanguage(env);
    const record = await translateAndStore(env, await sourceFromEmail(message, env), lang);
    const base = (env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
    subject = `Terjuma: ${record.title}`;
    text = `The ${lang.name} translation is ready:\n\n${base}/s/${record.id}\n\nShare this link. It shows the key points and the full translation.`;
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
