// The public gallery of designs made in the editor (/gallery/). Nothing is
// in it unless its maker posts it: a design stays private to their browser
// (and account) until they press Post, and they can take it down again.
// Posting needs an account, so a post has an owner who can remove it, and
// admins can take any post down. What's shown is only what the maker typed:
// a title, a note, the picture and the design; never who made it.
//
//   /api/gallery           GET a page of posts; POST one (signed in); DELETE ?slug=
//   /api/gallery/item      GET ?slug= the design, to open or remix in the editor
//   /api/gallery/mine      GET ?uid= this account's post of a design, if any
//   /gallery/<slug>        the post's page, with its title and picture in the HTML
//   /gallery/<slug>.jpg    its picture
//   /gallery/sitemap.xml   every post, for search engines

import { currentUser, isAdmin } from "./accounts.js";

const json = (obj, status = 200, headers = {}) => Response.json(obj, { status, headers: { "Cache-Control": "no-store", ...headers } });
const DATA_LIMIT = 1800000;
const PAGE = 24;
const SLUG = /^[a-z0-9-]{3,90}$/;

let ready;
export function ensureGallery(env) {
  ready ??= env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS gallery (
      slug TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      uid TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT,
      preview TEXT,
      data TEXT NOT NULL,
      size TEXT,
      parts INTEGER,
      remixes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS gallery_new ON gallery(created_at)"),
    env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS gallery_design ON gallery(user_id, uid)"),
  ]).catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

const clean = (text, max) => String(text ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const slugOf = (title) => {
  const base = clean(title, 60).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-|-$/g, "") || "design";
  const tail = crypto.getRandomValues(new Uint8Array(4)).reduce((s, b) => s + b.toString(36).padStart(2, "0"), "").slice(0, 6);
  return `${base}-${tail}`;
};
// The picture's bytes, or null when it isn't a whole JPEG. A picture that
// doesn't decode was showing as a broken image on the gallery (and its .jpg
// answered 500), so one is never stored and never served.
export function jpegBytes(u) {
  const b64 = typeof u === "string" && u.length <= 200000 ? u.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/)?.[1] : null;
  if (!b64 || b64.length % 4) return null;
  let bytes;
  try {
    bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  const n = bytes.length;
  return n > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[n - 2] === 0xff && bytes[n - 1] === 0xd9 ? bytes : null;
}
const jpeg = (u) => (jpegBytes(u) ? u : null);
const card = (r) => ({ slug: r.slug, title: r.title, note: r.note, size: r.size, parts: r.parts, remixes: r.remixes, created_at: r.created_at, picture: r.preview ? `/gallery/${r.slug}.jpg` : null });

async function list(request, env) {
  const url = new URL(request.url);
  const before = url.searchParams.get("before");
  const rows = before
    ? await env.DB.prepare("SELECT slug, title, note, size, parts, remixes, created_at, preview IS NOT NULL AS preview FROM gallery WHERE created_at < ? ORDER BY created_at DESC LIMIT ?").bind(before, PAGE + 1).all()
    : await env.DB.prepare("SELECT slug, title, note, size, parts, remixes, created_at, preview IS NOT NULL AS preview FROM gallery ORDER BY created_at DESC LIMIT ?").bind(PAGE + 1).all();
  const items = rows.results.slice(0, PAGE).map(card);
  return json({ items, next: rows.results.length > PAGE ? items[items.length - 1].created_at : null }, 200, { "Cache-Control": "public, max-age=60" });
}

async function post(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in to post to the gallery." }, 401);
  const body = await request.json().catch(() => ({}));
  const doc = body.doc;
  if (!doc || doc.format !== "printyours-design" || !Array.isArray(doc.features) || !doc.features.length) return json({ error: "There's no design to post." }, 400);
  const data = JSON.stringify(doc);
  if (data.length > DATA_LIMIT) return json({ error: "This design is too big to post (an import with very many triangles). Export that part a little coarser and import it again." }, 413);
  const uid = clean(doc.uid, 40);
  const title = clean(body.title || doc.name, 80);
  if (!uid || !title) return json({ error: "Give it a title." }, 400);
  const note = clean(body.note, 500) || null;
  const preview = jpeg(body.preview);
  const size = clean(body.size, 40) || null;
  const parts = Number.isInteger(body.parts) ? Math.max(0, Math.min(999, body.parts)) : null;
  const had = await env.DB.prepare("SELECT slug FROM gallery WHERE user_id = ? AND uid = ?").bind(user.id, uid).first();
  if (had) {
    await env.DB.prepare("UPDATE gallery SET title = ?, note = ?, preview = COALESCE(?, preview), data = ?, size = ?, parts = ?, updated_at = datetime('now') WHERE slug = ?")
      .bind(title, note, preview, data, size, parts, had.slug)
      .run();
    return json({ ok: true, slug: had.slug, updated: true });
  }
  const slug = slugOf(title);
  await env.DB.prepare("INSERT INTO gallery (slug, user_id, uid, title, note, preview, data, size, parts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(slug, user.id, uid, title, note, preview, data, size, parts)
    .run();
  return json({ ok: true, slug });
}

async function remove(request, env) {
  const slug = new URL(request.url).searchParams.get("slug") || "";
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in first." }, 401);
  const admin = await isAdmin(request, env);
  const res = admin
    ? await env.DB.prepare("DELETE FROM gallery WHERE slug = ?").bind(slug).run()
    : await env.DB.prepare("DELETE FROM gallery WHERE slug = ? AND user_id = ?").bind(slug, user.id).run();
  return res.meta?.changes ? json({ ok: true }) : json({ error: "Not found" }, 404);
}

async function gallery(request, env) {
  await ensureGallery(env);
  if (request.method === "GET") return list(request, env);
  if (request.method === "POST") return post(request, env);
  if (request.method === "DELETE") return remove(request, env);
  return json({ error: "GET, POST or DELETE" }, 405);
}

async function item(request, env) {
  await ensureGallery(env);
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") || "";
  if (!SLUG.test(slug)) return json({ error: "Not found" }, 404);
  const row = await env.DB.prepare("SELECT * FROM gallery WHERE slug = ?").bind(slug).first();
  if (!row) return json({ error: "Not found" }, 404);
  const user = await currentUser(request, env);
  const yours = Boolean(user && user.id === row.user_id);
  // Someone else opening it to make their own: counted on its card.
  if (url.searchParams.get("remix") === "1" && !yours) await env.DB.prepare("UPDATE gallery SET remixes = remixes + 1 WHERE slug = ?").bind(slug).run();
  return json({ post: { ...card(row), data: JSON.parse(row.data), yours, canRemove: yours || (await isAdmin(request, env)) } });
}

async function mine(request, env) {
  await ensureGallery(env);
  const user = await currentUser(request, env);
  if (!user) return json({ post: null });
  const uid = new URL(request.url).searchParams.get("uid") || "";
  const row = await env.DB.prepare("SELECT slug, title, note, size, parts, remixes, created_at, preview FROM gallery WHERE user_id = ? AND uid = ?").bind(user.id, uid).first();
  return json({ post: row ? card(row) : null });
}

const needsDb = (fn) => (request, env) => (env.DB ? fn(request, env) : json({ error: "The gallery isn't switched on here" }, 503));
export const galleryRoutes = {
  gallery: needsDb(gallery),
  "gallery/item": needsDb(item),
  "gallery/mine": needsDb(mine),
};

// --- pages -------------------------------------------------------------------

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

class SetAttr {
  constructor(attr, value) {
    this.attr = attr;
    this.value = value;
  }
  element(el) {
    el.setAttribute(this.attr, this.value);
  }
}
// (Not a field called "text": HTMLRewriter would take it for a text handler.)
class SetText {
  constructor(content) {
    this.content = content;
  }
  element(el) {
    el.setInnerContent(this.content);
  }
}
class Append {
  constructor(html) {
    this.html = html;
  }
  element(el) {
    el.append(this.html, { html: true });
  }
}

// The shell page (gallery/index.html, built by Vite) with what a search
// engine or a link preview needs written in: the title, description,
// picture, links to the posts, and the data the page starts from.
async function shell(request, env, { title, description, canonical, image, body, data, head = "", status = 200 }) {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new Request(new URL("/gallery/", url), request));
  const out = new HTMLRewriter()
    .on("title", new SetText(title))
    .on('meta[name="description"]', new SetAttr("content", description))
    .on('meta[property="og:title"]', new SetAttr("content", title))
    .on('meta[name="twitter:title"]', new SetAttr("content", title))
    .on('meta[property="og:description"]', new SetAttr("content", description))
    .on('meta[name="twitter:description"]', new SetAttr("content", description))
    .on('meta[property="og:url"]', new SetAttr("content", canonical))
    .on('link[rel="canonical"]', new SetAttr("href", canonical))
    .on('meta[property="og:image"]', new SetAttr("content", image || `${url.origin}/og-image.jpg`))
    .on('meta[name="twitter:image"]', new SetAttr("content", image || `${url.origin}/og-image.jpg`))
    .on("head", new Append(head))
    .on("#root", new SetText(""))
    .on("#root", new Append(body))
    .on("body", new Append(`<script type="application/json" id="gallery-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`))
    .transform(page);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=60");
  return new Response(out.body, { status, headers });
}

export async function galleryPage(request, env) {
  const url = new URL(request.url);
  const origin = url.origin;
  if (!env.DB) return env.ASSETS.fetch(request);
  await ensureGallery(env);
  const rest = url.pathname.replace(/^\/gallery\/?/, "");

  if (rest === "sitemap.xml") {
    const rows = await env.DB.prepare("SELECT slug, updated_at FROM gallery ORDER BY created_at DESC LIMIT 5000").all();
    const urls = [`<url><loc>${origin}/gallery/</loc><changefreq>daily</changefreq></url>`, ...rows.results.map((r) => `<url><loc>${origin}/gallery/${r.slug}</loc><lastmod>${r.updated_at.slice(0, 10)}</lastmod></url>`)];
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
  }

  const picture = rest.match(/^([a-z0-9-]{3,90})\.jpg$/);
  if (picture) {
    const row = await env.DB.prepare("SELECT preview FROM gallery WHERE slug = ?").bind(picture[1]).first();
    const bytes = jpegBytes(row?.preview);
    if (!bytes) return new Response("Not found", { status: 404 });
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
  }

  if (!rest) {
    const rows = await env.DB.prepare("SELECT slug, title, note, size, parts, remixes, created_at, preview IS NOT NULL AS preview FROM gallery ORDER BY created_at DESC LIMIT ?").bind(PAGE + 1).all();
    const items = rows.results.slice(0, PAGE).map(card);
    const links = items.map((p) => `<li><a href="/gallery/${esc(p.slug)}">${esc(p.title)}</a></li>`).join("");
    return shell(request, env, {
      title: "Gallery: parts designed by Print Yours customers | Print Yours",
      description: "3D printable parts and gifts designed in the Print Yours editor. Open any one to change it and make it your own, or have it printed in Vancouver.",
      canonical: `${origin}/gallery/`,
      image: `${origin}/og-image.jpg`,
      body: `<main><h1>Gallery</h1><p>Parts designed in the Print Yours editor. Open one to remix it or have it printed.</p><ul>${links}</ul></main>`,
      data: { items, next: rows.results.length > PAGE ? items[items.length - 1].created_at : null },
    });
  }

  const slug = rest.replace(/\/$/, "");
  const row = SLUG.test(slug) ? await env.DB.prepare("SELECT slug, title, note, size, parts, remixes, created_at, preview IS NOT NULL AS preview FROM gallery WHERE slug = ?").bind(slug).first() : null;
  if (!row) {
    return shell(request, env, {
      title: "Not in the gallery | Print Yours",
      description: "That design isn't in the gallery: its maker may have taken it down.",
      canonical: `${origin}/gallery/`,
      body: "<main><h1>Not in the gallery</h1><p>Its maker may have taken it down. <a href=\"/gallery/\">See the gallery</a>.</p></main>",
      data: { missing: slug },
      status: 404,
    });
  }
  const p = card(row);
  const description = clean(`${p.note ? `${p.note}${/[.!?]$/.test(p.note) ? "" : "."} ` : ""}A 3D printable design${p.size ? `, ${p.size}` : ""}, made in the Print Yours editor. Open it to change it, or have it printed in Vancouver.`, 300);
  const ld = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: p.title,
    description,
    url: `${origin}/gallery/${p.slug}`,
    ...(p.picture && { image: `${origin}${p.picture}` }),
    dateCreated: p.created_at.slice(0, 10),
    isAccessibleForFree: true,
  };
  return shell(request, env, {
    title: `${p.title}: 3D printable design | Print Yours`,
    description,
    canonical: `${origin}/gallery/${p.slug}`,
    image: p.picture ? `${origin}${p.picture}` : `${origin}/og-image.jpg`,
    body: `<main><h1>${esc(p.title)}</h1>${p.picture ? `<img src="${esc(p.picture)}" alt="${esc(p.title)}" width="512" height="512" />` : ""}<p>${esc(description)}</p><p><a href="/design/?remix=${esc(p.slug)}">Open it in the editor</a> · <a href="/gallery/">More designs</a></p></main>`,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    data: { post: p },
  });
}
