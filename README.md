# Terjuma

Translate things you read and share them with people who read another
language. Turkish is the default; 19 languages are supported.

Give it a link, pasted text, or a forwarded email. It produces one private web
page in the chosen language with two tabs: the key points and the full
translation. You send the page's link to whoever should read it (WhatsApp, SMS,
anything).

It runs as a single Cloudflare Worker: the web page, storage (Workers KV) and
inbound email (Email Routing). Translation is done by a model called through
OpenRouter.

## Set up

You need a Cloudflare account, an OpenRouter API key with a credit limit
(<https://openrouter.ai/keys>), and Node.js 20 or newer.

```sh
npm install
npx wrangler login
npx wrangler deploy
```

This serves the Worker at <https://terjuma.com> (see `routes` in
`wrangler.toml`). Then set the secret:

```sh
npx wrangler secret put OPENROUTER_API_KEY  # your OpenRouter key
```

### Forwarding email

1. Cloudflare dashboard → terjuma.com → **Email** → **Email Routing** → enable it.
2. **Routing rules** → set the **catch-all address** to **Send to a Worker** →
   `terjuma`.

The address picks the language: `tr@terjuma.com` translates into Turkish,
`es@terjuma.com` into Spanish, and so on for every code in `src/langs.ts`. Any
other address uses the default language. Anyone can forward an email and gets a
reply containing the share link. An email containing nothing but a link
translates that page.

## Use

Open <https://terjuma.com>, paste a link or text, pick the language to
translate into (it remembers your last choice) and press **Translate**. Copy
the link or send it straight to WhatsApp. The page is open to everyone. Each
browser lists the translations it created, and only that browser can delete
them; translations made by email are not listed anywhere.

## Things to know

- **Share links are unlisted, not password-protected.** Anyone who has a link
  can read that page. Links contain 128 random bits, and pages are marked
  `noindex`. Delete a translation to make its link stop working.
- **Podcast episodes** are transcribed and then translated. Accepted links:
  an Apple Podcasts episode, an episode page that exposes its audio file, an
  RSS feed (newest episode), or a direct audio file. Limits: 150 MB per
  episode (about two and a half hours), and files over 10 MB must be MP3.
  Spotify and YouTube links do not work. The speech-to-text model is set by
  `OPENROUTER_STT_MODEL` and is billed to the same OpenRouter key.
- **Some links cannot be read**: paywalled pages, pages that need a login or
  JavaScript, and sites that block automated requests. The page tells you;
  paste the text instead. PDFs and other non-HTML links are not supported.
- **The site and the email address are open to anyone.** Every translation
  spends API credit. Two things cap it: each visitor (IP address or email
  sender) gets `DAILY_LIMIT` translations a day, and the OpenRouter key has a
  credit limit. When either is reached, translations fail with a message saying
  so.
- **Clearing browser data loses the list and the ability to delete.** The
  shared links keep working.
- **Limits**: 150,000 characters per text. Texts are never silently shortened;
  longer ones are refused with a message.
- **Cost**: OpenRouter bills per use. The model is set by `OPENROUTER_MODEL`
  in `wrangler.toml`; any model on <https://openrouter.ai/models> works, though
  one with a small output limit will reject or cut short long texts.
- Machine translation can be wrong. Every page says so in its own language.
- **Languages** live in `src/langs.ts`, each with the few phrases shown on the
  shared page. `DEFAULT_LANG` in `wrangler.toml` sets the default. To add one,
  add an entry there.

## Develop

```sh
printf 'OPENROUTER_API_KEY=sk-or-...\n' > .dev.vars
npm run dev
npm run typecheck
```

Layout: `src/index.ts` (routes), `src/extract.ts` (link → text), `src/podcast.ts` (episode → transcript),
`src/translate.ts` (prompts and OpenRouter calls), `src/email.ts` (inbound email),
`src/langs.ts` (languages), `src/store.ts` (KV), `src/pages.ts` and `src/markdown.ts` (HTML).
