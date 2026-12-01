# Tercüman

Translate things you read into Turkish and share them with family members who
do not read English.

Give it a link, pasted text, or a forwarded email. It produces one private web
page in Turkish with two tabs:

- **Önemli Noktalar** – the key points
- **Tam Çeviri** – the full translation

You send the page's link to your family (WhatsApp, SMS, anything).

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

The first deploy creates the KV namespace and prints the Worker's address
(`https://tercuman.<your-subdomain>.workers.dev`). Then set the secrets:

```sh
npx wrangler secret put OPENROUTER_API_KEY  # your OpenRouter key
npx wrangler secret put ACCESS_KEY          # a long password of your choice for the web page
```

Put the Worker's address in `PUBLIC_BASE_URL` in `wrangler.toml` and run
`npx wrangler deploy` again. It is only used for the link in email replies.

### Forwarding email

This part needs a domain whose DNS is managed by Cloudflare.

1. Cloudflare dashboard → your domain → **Email** → **Email Routing** → enable it.
2. **Routing rules** → create an address such as `cevir@yourdomain.com` with the
   action **Send to a Worker** → `tercuman`.

Anyone can forward an email to that address and gets a reply containing the
share link. An email containing nothing but a link translates that page.

## Use

Open the Worker's address, enter your `ACCESS_KEY` once, then paste a link or
text and press **Translate**. Copy the link or send it straight to WhatsApp.
Recent translations (including ones that arrived by email) are listed below the
form, where they can be deleted.

## Things to know

- **Share links are unlisted, not password-protected.** Anyone who has a link
  can read that page. Links contain 128 random bits, and pages are marked
  `noindex`. Delete a translation to make its link stop working.
- **Some links cannot be read**: paywalled pages, pages that need a login or
  JavaScript, and sites that block automated requests. The page tells you;
  paste the text instead. PDFs and other non-HTML links are not supported.
- **The email address is open to anyone who knows it.** Every email spends API
  credit and adds an entry to your list, so keep a credit limit on the
  OpenRouter key and do not publish the address. When the limit is reached,
  translations fail with a message saying so.
- **Limits**: 150,000 characters per text. Texts are never silently shortened;
  longer ones are refused with a message.
- **Cost**: OpenRouter bills per use. The model is set by `OPENROUTER_MODEL`
  in `wrangler.toml`; any model on <https://openrouter.ai/models> works, though
  one with a small output limit will reject or cut short long texts.
- Machine translation can be wrong. Every page says so in Turkish.

## Develop

```sh
printf 'OPENROUTER_API_KEY=sk-or-...\nACCESS_KEY=dev\n' > .dev.vars
npm run dev
npm run typecheck
```

Layout: `src/index.ts` (routes), `src/extract.ts` (link → text),
`src/translate.ts` (prompts and OpenRouter calls), `src/email.ts` (inbound email),
`src/store.ts` (KV), `src/pages.ts` and `src/markdown.ts` (HTML).
