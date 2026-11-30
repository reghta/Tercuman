# Tercüman

Translate things you read into Turkish and share them with family members who
do not read English.

Give it a link, pasted text, or a forwarded email. It produces one private web
page in Turkish with two tabs:

- **Önemli Noktalar** – the key points
- **Tam Çeviri** – the full translation

You send the page's link to your family (WhatsApp, SMS, anything).

It runs as a single Cloudflare Worker: the web page, storage (Workers KV) and
inbound email (Email Routing). Translation is done by Claude through the
Anthropic API.

## Set up

You need a Cloudflare account, an Anthropic API key
(<https://console.anthropic.com>), and Node.js 20 or newer.

```sh
npm install
npx wrangler login
npx wrangler deploy
```

The first deploy creates the KV namespace and prints the Worker's address
(`https://tercuman.<your-subdomain>.workers.dev`). Then set the secrets:

```sh
npx wrangler secret put ANTHROPIC_API_KEY   # your Anthropic key
npx wrangler secret put ACCESS_KEY          # a long password of your choice for the web page
npx wrangler secret put ALLOWED_SENDERS     # your email address(es), comma-separated
```

Put the Worker's address in `PUBLIC_BASE_URL` in `wrangler.toml` and run
`npx wrangler deploy` again. It is only used for the link in email replies.

### Forwarding email

This part needs a domain whose DNS is managed by Cloudflare.

1. Cloudflare dashboard → your domain → **Email** → **Email Routing** → enable it.
2. **Routing rules** → create an address such as `cevir@yourdomain.com` with the
   action **Send to a Worker** → `tercuman`.

Forward any email to that address from an address listed in `ALLOWED_SENDERS`.
You get a reply containing the share link. Mail from any other sender is
rejected. An email containing nothing but a link translates that page.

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
- **The sender check uses the envelope sender**, which can be forged. The worst
  an attacker who knows both addresses can do is spend API credit and add
  entries to your list.
- **Limits**: 150,000 characters per text. Texts are never silently shortened;
  longer ones are refused with a message.
- **Cost**: Anthropic bills per use. The model is set by `CLAUDE_MODEL` in
  `wrangler.toml`.
- Machine translation can be wrong. Every page says so in Turkish.

## Develop

```sh
printf 'ANTHROPIC_API_KEY=sk-ant-...\nACCESS_KEY=dev\nALLOWED_SENDERS=you@example.com\n' > .dev.vars
npm run dev
npm run typecheck
```

Layout: `src/index.ts` (routes), `src/extract.ts` (link → text),
`src/translate.ts` (Claude prompts and calls), `src/email.ts` (inbound email),
`src/store.ts` (KV), `src/pages.ts` and `src/markdown.ts` (HTML).
