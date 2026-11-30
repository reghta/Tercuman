import { Source, UserError } from "./types";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–",
  hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", copy: "©", euro: "€", pound: "£",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return ENTITIES[body.toLowerCase()] ?? whole;
  });
}

function tidy(s: string): string {
  return decodeEntities(s)
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Returns the single http(s) address if the input is nothing but one address. */
export function asSingleUrl(input: string): string | null {
  const t = input.trim();
  if (!/^https?:\/\/\S+$/i.test(t)) return null;
  try {
    return new URL(t).toString();
  } catch {
    return null;
  }
}

const SKIP = "script,style,noscript,template,svg,iframe,nav,footer,aside,form,button,select,figcaption";
const BLOCKS = "p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th";
const PREFIX: Record<string, string> = { h1: "# ", h2: "## ", h3: "### ", h4: "### ", h5: "### ", h6: "### ", li: "- " };

/** Pulls the readable text out of an HTML document. */
export async function htmlToText(html: Response | string): Promise<{ title: string; text: string }> {
  let skip = 0;
  let inArticle = 0;
  let sawArticle = false;
  let titleTag = "";
  let ogTitle = "";
  let all = "";
  let article = "";
  const push = (s: string) => {
    all += s;
    if (inArticle > 0) article += s;
  };

  const rewriter = new HTMLRewriter()
    .on("title", {
      text(t) {
        titleTag += t.text;
      },
    })
    .on('meta[property="og:title"]', {
      element(e) {
        ogTitle = e.getAttribute("content") ?? "";
      },
    })
    .on(SKIP, {
      element(e) {
        skip++;
        e.onEndTag(() => {
          skip--;
        });
      },
    })
    .on("article,main", {
      element(e) {
        inArticle++;
        sawArticle = true;
        e.onEndTag(() => {
          inArticle--;
        });
      },
    })
    .on(BLOCKS, {
      element(e) {
        if (skip > 0) return;
        push("\n\n" + (PREFIX[e.tagName] ?? ""));
        try {
          e.onEndTag(() => push("\n\n"));
        } catch {
          /* element has no end tag */
        }
      },
    })
    .on("br", {
      element() {
        if (skip === 0) push("\n");
      },
    })
    .on("body", {
      text(t) {
        if (skip === 0 && t.text) push(t.text.replace(/\s+/g, " "));
      },
    });

  const response = typeof html === "string" ? new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }) : html;
  await rewriter.transform(response).arrayBuffer();

  const articleText = tidy(article);
  const text = sawArticle && articleText.length > 600 ? articleText : tidy(all);
  return { title: tidy(ogTitle || titleTag), text };
}

export async function fetchArticle(url: string): Promise<Source> {
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "accept-language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new UserError("Could not reach that address. Open the page yourself and paste its text instead.");
  }
  if (!response.ok) {
    throw new UserError(`The site refused the request (HTTP ${response.status}). Open the page yourself and paste its text instead.`);
  }
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  if (type.startsWith("text/plain")) {
    return { text: (await response.text()).trim(), sourceUrl: url, origin: "link" };
  }
  if (!type.includes("html")) {
    throw new UserError(`That link is not a web page (${type || "unknown type"}). Paste the text instead.`);
  }
  const { title, text } = await htmlToText(response);
  if (text.length < 200) {
    throw new UserError("Could not find readable text on that page (it may need a login or JavaScript). Open the page yourself and paste its text instead.");
  }
  return { text, title: title || undefined, sourceUrl: url, origin: "link" };
}
