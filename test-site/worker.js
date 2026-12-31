// A private copy of the site for trying things before they go live: the real
// pages and the real Worker code, but nothing it does leaves the copy.
//
// - Opens only with ?key=<TEST_KEY> (a secret on this Worker); a cookie
//   remembers it. Search engines are told to keep out.
// - Orders and emails aren't sent. They're listed at /test/sent instead.
// - Files go to a bucket of their own that empties itself after a day.
// - Of the API, only the quote form's routes work.
import site from "../cloudflare/worker.js";

const ROUTES = new Set(["slice", "quote-upload", "print-requests", "notify-request", "quote-confirm", "sticker-file"]);
const SENT = "test/sent/";

// Everything the site's code sends out (the store, email) is written down
// here instead. Bindings, the slicer included, don't go through fetch.
let bucket;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const body = await request.text();
  const at = new Date().toISOString();
  const { host, pathname } = new URL(request.url);
  await bucket.put(`${SENT}${at}-${crypto.randomUUID().slice(0, 4)}`, JSON.stringify({ at, to: host + pathname, body }));
  return Response.json({ ok: true, id: "test" });
};

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ENTITIES[c]);

const STYLE =
  "body{font:16px/1.5 system-ui;max-width:640px;margin:0 auto;padding:16px}" +
  "pre{white-space:pre-wrap;background:#f4f1ea;padding:12px;border-radius:12px}" +
  "iframe{width:100%;height:640px;border:1px solid #ddd;border-radius:12px}";

function card({ to, body }) {
  let b = {};
  try {
    b = JSON.parse(body);
  } catch {
    // Shown without its contents.
  }
  if (b.html) {
    return `<h2>Email to ${esc([b.to].flat().join(", "))}</h2><p>${esc(b.subject)}</p><iframe sandbox srcdoc="${esc(b.html)}"></iframe>`;
  }
  const what = to.endsWith("notify-request") ? "What your notification email is made from" : "The request, as it's filed in your admin panel";
  const facts = [`$${b.totalCost}`, `${b.weightG} g`, `${b.printTimeHrs} h`, b.material, `quantity ${b.quantity}`].join(" | ");
  return `<h2>${what}</h2><pre>${esc(b.details)}\n\n${esc(facts)}</pre>`;
}

async function sentPage(env) {
  const { objects } = await env.UPLOADS.list({ prefix: SENT, limit: 1000 });
  const last = await Promise.all(objects.slice(-9).reverse().map(async (o) => (await env.UPLOADS.get(o.key)).json()));
  const html =
    `<!doctype html><meta name="viewport" content="width=device-width"><title>Test copy: what would have been sent</title><style>${STYLE}</style>` +
    `<p><a href="/#quote">Back to the test site</a></p><h1>What would have been sent</h1><p>Nothing here left the test copy. Newest first.</p>` +
    (last.map(card).join("") || "<p>Nothing yet.</p>");
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
}

const BANNER =
  '<div style="position:fixed;left:0;top:0;z-index:99999;background:#b91c1c;color:#fff;font:600 12px/1.4 system-ui;padding:4px 10px;border-radius:0 0 10px 0">' +
  'Test copy, nothing is sent. <a href="/test/sent" style="color:#fff;text-decoration:underline">See what would be</a></div>';

export default {
  async fetch(request, env, ctx) {
    bucket = env.UPLOADS;
    const url = new URL(request.url);
    const key = env.TEST_KEY;
    if (key && url.searchParams.get("key") === key) {
      const cookie = `test_key=${key}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`;
      return new Response(null, { status: 302, headers: { location: `${url.pathname}#quote`, "set-cookie": cookie } });
    }
    const cookies = (request.headers.get("cookie") || "").split(/;\s*/);
    if (!key || !cookies.includes(`test_key=${key}`)) {
      return new Response("Not found", { status: 404, headers: { "x-robots-tag": "noindex" } });
    }

    if (url.pathname === "/test/sent") return sentPage(env);
    if (url.pathname.startsWith("/api/")) {
      if (!ROUTES.has(url.pathname.slice("/api/".length))) return Response.json({ error: "Not on the test copy" }, { status: 404 });
      return site.fetch(request, env, ctx);
    }
    const res = await env.ASSETS.fetch(request);
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    const page = new HTMLRewriter().on("body", { element: (el) => void el.append(BANNER, { html: true }) }).transform(res);
    const headers = new Headers(page.headers);
    headers.set("x-robots-tag", "noindex");
    headers.set("cache-control", "no-store");
    return new Response(page.body, { status: page.status, headers });
  },
};
