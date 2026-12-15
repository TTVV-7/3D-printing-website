// Print timelapses on customer orders (Cloudflare only). An admin attaches a
// video to an order from /account/ → All orders; the customer who sent that
// order sees it on their own order card and can play or download it. Nobody
// else can: videos sit in the private R2 bucket (UPLOADS, under
// timelapses/<order id>/) and are only ever served through this Worker.
//
//   POST   /api/account/timelapses?order=&name=&email=1   the video as the body
//                                    (admins only); email=1 tells the customer
//   DELETE /api/account/timelapses?id=                    (admins only)
//   GET    /api/account/timelapse?id=[&download=1]        the video itself, for
//                                    the order's customer or an admin; takes
//                                    Range requests so phones can stream and seek
//
// The table makes itself on first use (ensureTimelapses), like the newer
// columns in cloudflare/events.js; it's also in cloudflare/schema.sql.
import { esc, layout, sendMail } from "../api/_mail.js";

// A Worker takes request bodies up to 100 MB on the Free and Pro plans.
export const MAX_BYTES = 95 * 1024 * 1024;
// What browsers play in a <video>: Bambu's raw .avi isn't one of them.
const TYPES = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

let ready;
export function ensureTimelapses(env) {
  ready ??= env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS timelapses (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        key TEXT NOT NULL,
        name TEXT,
        type TEXT,
        size INTEGER,
        emailed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS timelapses_order ON timelapses(order_id, created_at)"),
  ]).catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}

const out = (t) => ({
  id: t.id,
  name: t.name,
  size: t.size,
  emailed: Boolean(t.emailed),
  created_at: t.created_at,
  url: `/api/account/timelapse?id=${encodeURIComponent(t.id)}`,
});

// The timelapses of these orders, as { order id: [timelapse, ...] }, oldest
// first. `orders` are rows already allowed to whoever is asking.
export async function timelapsesFor(env, orders) {
  const ids = orders.map((o) => o.id);
  if (!ids.length) return {};
  await ensureTimelapses(env);
  const found = {};
  // D1 binds at most 100 values per statement.
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    const rows = await env.DB.prepare(`SELECT * FROM timelapses WHERE order_id IN (${part.map(() => "?").join(",")}) ORDER BY created_at`)
      .bind(...part)
      .all();
    for (const t of rows.results) (found[t.order_id] ??= []).push(out(t));
  }
  return found;
}

// Upload name → a tidy file name for the customer's download.
const cleanName = (name, ext) => {
  const base = String(name || "")
    .replace(/\.[^.]*$/, "")
    .replace(/[^\w\- ]+/g, " ")
    .trim()
    .slice(0, 60);
  return `${base || "timelapse"}.${ext}`;
};

async function emailCustomer(request, order) {
  const origin = new URL(request.url).origin;
  const title = order.title || "your print";
  return sendMail({
    to: order.email,
    subject: "Watch your print being made",
    html: layout({
      heading: "Your print's timelapse is ready",
      intro: `We filmed ${esc(title)} on the printer, start to finish. Watch it or download it from your account.`,
      body: `${
        order.thumbnail ? `<img src="${esc(origin + order.thumbnail)}" alt="" width="160" style="display:block;border-radius:12px;margin:0 0 16px;max-width:160px">` : ""
      }<p style="margin:0 0 8px"><a href="${esc(origin)}/account/" style="display:inline-block;background:#ff5b1f;color:#fff;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:999px">Watch the timelapse</a></p>
<p style="margin:12px 0 0;font-size:13px;color:#7a8494">Sign in with this email address to see it. It's private to you.</p>`,
    }),
    text: `Your print's timelapse is ready.\nWe filmed ${title} on the printer, start to finish. Sign in with this email to watch or download it:\n${origin}/account/`,
  });
}

// Admins: add (POST) or remove (DELETE) a timelapse. `isAdmin` comes from
// cloudflare/accounts.js, passed in to keep the two files from importing
// each other.
export async function adminTimelapses(request, env, isAdmin) {
  if (!(await isAdmin(request, env))) return json({ error: "Not found" }, 404);
  if (!env.UPLOADS) return json({ error: "File storage isn't set up here" }, 503);
  await ensureTimelapses(env);
  const url = new URL(request.url);

  if (request.method === "DELETE") {
    const t = await env.DB.prepare("SELECT * FROM timelapses WHERE id = ?").bind(url.searchParams.get("id") || "").first();
    if (!t) return json({ error: "No such timelapse" }, 404);
    await env.UPLOADS.delete(t.key);
    await env.DB.prepare("DELETE FROM timelapses WHERE id = ?").bind(t.id).run();
    return json({ ok: true });
  }
  if (request.method !== "POST") return json({ error: "POST or DELETE" }, 405);

  const order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?").bind(url.searchParams.get("order") || "").first();
  if (!order) return json({ error: "No such order" }, 404);
  const name = url.searchParams.get("name") || "";
  const ext = (/\.([a-z0-9]+)$/i.exec(name)?.[1] || "").toLowerCase();
  if (!TYPES[ext]) {
    return json({ error: ext === "avi" ? "Browsers can't play .avi. Convert it to MP4 first." : "Pick an MP4, MOV or WebM video." }, 400);
  }
  const size = Number(request.headers.get("content-length") || 0);
  if (!size || !request.body) return json({ error: "Empty file" }, 400);
  if (size > MAX_BYTES) return json({ error: `That video is over ${Math.round(MAX_BYTES / 1048576)} MB. Shrink it first.` }, 413);

  const id = crypto.randomUUID();
  // Order ids are word characters already; the check keeps the key tidy anyway.
  const key = `timelapses/${String(order.id).replace(/[^\w-]/g, "_")}/${id}.${ext}`;
  try {
    await env.UPLOADS.put(key, request.body, { httpMetadata: { contentType: TYPES[ext] } });
  } catch (err) {
    console.error("timelapse upload:", err.message);
    return json({ error: "Couldn't store the video" }, 502);
  }
  const emailed = url.searchParams.get("email") === "1" ? await emailCustomer(request, order) : false;
  await env.DB.prepare("INSERT INTO timelapses (id, order_id, key, name, type, size, emailed) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, order.id, key, cleanName(name, ext), TYPES[ext], size, emailed ? 1 : 0)
    .run();
  return json({ ok: true, id, emailed: Boolean(emailed) });
}

// "bytes=0-" etc. → what R2's get() takes, or null for the whole file.
function rangeOf(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || "");
  if (!m || (!m[1] && !m[2])) return null;
  if (!m[1]) {
    const suffix = Math.min(Number(m[2]), size);
    return { offset: size - suffix, length: suffix };
  }
  const offset = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (offset >= size || end < offset) return "bad";
  return { offset, length: end - offset + 1 };
}

// The video, to the customer whose order it is or to an admin. Anyone else,
// signed in or not, gets the same 404 as for a video that doesn't exist.
export async function serveTimelapse(request, env, currentUser, admins) {
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "GET only" }, 405);
  const user = await currentUser(request, env);
  if (!user || !env.UPLOADS) return json({ error: "Not found" }, 404);
  await ensureTimelapses(env);
  const url = new URL(request.url);
  const t = await env.DB.prepare("SELECT t.*, o.email FROM timelapses t JOIN orders o ON o.id = t.order_id WHERE t.id = ?")
    .bind(url.searchParams.get("id") || "")
    .first();
  if (!t || (t.email !== user.email && !admins(env).includes(user.email))) return json({ error: "Not found" }, 404);

  const head = await env.UPLOADS.head(t.key);
  if (!head) return json({ error: "Not found" }, 404);
  const range = rangeOf(request.headers.get("range"), head.size);
  if (range === "bad") return new Response(null, { status: 416, headers: { "content-range": `bytes */${head.size}` } });

  const headers = new Headers({
    "content-type": t.type || head.httpMetadata?.contentType || "video/mp4",
    "accept-ranges": "bytes",
    // Private to this person: browsers may keep it, shared caches mustn't.
    "cache-control": "private, max-age=3600",
    "content-disposition": `${url.searchParams.get("download") ? "attachment" : "inline"}; filename="${(t.name || "timelapse.mp4").replace(/"/g, "")}"`,
  });
  if (request.method === "HEAD") {
    headers.set("content-length", String(head.size));
    return new Response(null, { headers });
  }
  const obj = await env.UPLOADS.get(t.key, range ? { range } : undefined);
  if (!obj) return json({ error: "Not found" }, 404);
  if (range) {
    headers.set("content-range", `bytes ${range.offset}-${range.offset + range.length - 1}/${head.size}`);
    headers.set("content-length", String(range.length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set("content-length", String(head.size));
  return new Response(obj.body, { headers });
}
