// Admin charts for /account/ (the Stats tab, src/account/AdminStats.jsx):
// visits, page views, clicks, orders and uploads over time, by hour of the
// day, by page, by where people came from and where they are, and who's
// sending files. Read from the events table (cloudflare/events.js) and the
// orders and users tables (cloudflare/accounts.js).
//
//   GET /api/account/stats?days=30   admins only (anyone else gets a 404)
//
// Times are bucketed in Vancouver time, so "3 pm" means 3 pm in the shop.
import { currentUser, admins } from "./accounts.js";
import { ensureColumns } from "./events.js";

const TZ = "America/Vancouver";
const RANGES = [7, 30, 90, 365];
// Events that mean someone ordered or asked for something.
const ORDER_EVENTS = ["Quote submitted", "Sticker checkout", "Sticker request"];
const KINDS = ["quote", "sticker", "sticker-request", "club"];
// The part editor at /design: the steps that count as getting somewhere,
// each one "Design <step>" from src/design (see EVENTS in events.js).
const BUILT = ["Design extrude", "Design revolve", "Design preset placed", "Design template", "Design import", "Design loft", "Design sweep"];
const STARTED = [...BUILT, "Design sketch started", "Design new"];
const FUNNEL = [
  ["opened", "Opened the editor", null],
  ["started", "Started something", STARTED],
  ["built", "Made a solid", BUILT],
  ["exported", "Downloaded an STL or 3MF", ["Design exported"]],
  ["quote", "Opened a quote for it", ["Design quote opened"]],
  ["saved", "Saved it to their account", ["Design saved"]],
  ["posted", "Posted it to the gallery", ["Design posted"]],
];
// Steps that aren't tools, left out of "Tools used".
const NOT_TOOLS = new Set(["Design opened", "Design saved", "Design posted", "Design exported", "Design quote opened"]);

// A page view sent as the first page of a visit (a tab), from track().
const LANDING = `(name = 'Page view' AND detail LIKE '%"landing":true%')`;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

// "2026-10-30 17" (UTC) or "2026-10-30 17:04:11" (UTC) -> local date, weekday
// (0 = Monday) and hour. Cached: the same hour comes up many times.
const local = (() => {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hourCycle: "h23" });
  const WEEK = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const cache = new Map();
  return (utc) => {
    const key = utc.slice(0, 13);
    let out = cache.get(key);
    if (!out) {
      const p = Object.fromEntries(fmt.formatToParts(new Date(`${key.replace(" ", "T")}:00:00Z`)).map((x) => [x.type, x.value]));
      out = { date: `${p.year}-${p.month}-${p.day}`, weekday: WEEK[p.weekday], hour: Number(p.hour) % 24 };
      cache.set(key, out);
    }
    return out;
  };
})();

// Every local date in the range, oldest first, ending today.
// Steps calendar days from today's local date, so a DST change can't skip one.
function dateList(days) {
  const [y, m, d] = local(new Date().toISOString().replace("T", " ")).date.split("-").map(Number);
  const out = [];
  for (let i = days - 1; i >= 0; i--) out.push(new Date(Date.UTC(y, m - 1, d - i, 12)).toISOString().slice(0, 10));
  return out;
}

const grid = () => Array.from({ length: 7 }, () => Array(24).fill(0));
const parse = (text, fallback) => {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback; // clipped at 500 characters when it was stored
  }
};
const place = (r) => [r.city, r.region, r.country].filter(Boolean).join(", ");

export async function adminStats(request, env) {
  if (!env.DB) return json({ error: "No database bound (DB)" }, 503);
  const user = await currentUser(request, env);
  if (!user || !admins(env).includes(user.email)) return json({ error: "Not found" }, 404);
  await ensureColumns(env);

  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = RANGES.includes(asked) ? asked : 30;
  const since = `datetime('now', '-${days} days')`;
  const before = `datetime('now', '-${days * 2} days')`;
  const inRange = `at > ${since}`;
  const q = (sql) => env.DB.prepare(sql);
  const orderNames = ORDER_EVENTS.map((n) => `'${n}'`).join(", ");

  const results = await env.DB.batch([
    q(`SELECT strftime('%Y-%m-%d %H', at) h, name, COUNT(*) n, SUM(${LANDING}) visits FROM events WHERE ${inRange} AND name != 'Click' GROUP BY h, name`),
    q(`SELECT DISTINCT strftime('%Y-%m-%d %H', at) h, visitor FROM events WHERE ${inRange} AND visitor IS NOT NULL LIMIT 50000`),
    q(`SELECT page, COUNT(*) n, COUNT(DISTINCT visitor) visitors FROM events WHERE ${inRange} AND name = 'Page view' GROUP BY page ORDER BY n DESC LIMIT 15`),
    q(`SELECT json_extract(detail, '$.label') label, json_extract(detail, '$.href') href, COUNT(*) n, COUNT(DISTINCT page) pages FROM events
       WHERE ${inRange} AND name = 'Click' GROUP BY label, href ORDER BY n DESC LIMIT 15`),
    q(`SELECT source, SUM(${LANDING}) visits, SUM(name IN (${orderNames})) orders FROM events WHERE ${inRange} AND name != 'Click'
       GROUP BY source HAVING visits > 0 OR orders > 0 ORDER BY visits DESC, orders DESC LIMIT 15`),
    q(`SELECT country, COUNT(*) n FROM events WHERE ${inRange} AND name = 'Page view' GROUP BY country ORDER BY n DESC LIMIT 15`),
    q(`SELECT city, region, country, COUNT(*) n, COUNT(DISTINCT visitor) visitors FROM events
       WHERE ${inRange} AND name = 'Page view' AND city IS NOT NULL GROUP BY city, region, country ORDER BY n DESC LIMIT 15`),
    q(`SELECT device, COUNT(*) n FROM events WHERE ${inRange} AND name = 'Page view' GROUP BY device ORDER BY n DESC`),
    q(`SELECT name, COUNT(*) n FROM events WHERE ${inRange} AND name NOT IN ('Page view', 'Click') GROUP BY name ORDER BY n DESC`),
    q(`SELECT COUNT(*) visitors, SUM(visits > 1) came_back FROM (SELECT visitor, COUNT(DISTINCT visit) visits FROM events WHERE ${inRange} AND visitor IS NOT NULL GROUP BY visitor)`),
    q(`SELECT COUNT(*) views, COUNT(visitor) remembered FROM events WHERE ${inRange} AND name = 'Page view'`),
    q(`SELECT SUM(${LANDING}) visits, SUM(name = 'Page view') views FROM events WHERE at > ${before} AND at <= ${since}`),
    q(`SELECT id, email, kind, title, status, total, quantity, files, images, country, region, city, created_at FROM orders
       WHERE created_at > ${since} ORDER BY created_at DESC LIMIT 2000`),
    q(`SELECT COUNT(*) n FROM orders WHERE created_at > ${before} AND created_at <= ${since}`),
    q(`SELECT id, email, name, created_at FROM users`),
    q(`SELECT at, name, page, source, detail, country, region, city, device FROM events ORDER BY id DESC LIMIT 60`),
    // The editor: every step, with who took it (this page load's run id, else the visit or browser).
    q(`SELECT id, strftime('%Y-%m-%d %H', at) h, name, visitor, COALESCE(json_extract(detail, '$.run'), visit, visitor) who, json_extract(detail, '$.how') how FROM events
       WHERE ${inRange} AND name LIKE 'Design %' ORDER BY id LIMIT 50000`),
    q(`SELECT strftime('%Y-%m-%d %H', at) h, COALESCE(visit, visitor) who FROM events WHERE ${inRange} AND name = 'Page view' AND page LIKE '/design%'`),
    q(`SELECT COUNT(*) n FROM events WHERE ${inRange} AND name = 'Quote submitted' AND page LIKE '/design%'`),
    q(`SELECT COUNT(DISTINCT COALESCE(json_extract(detail, '$.run'), visit, visitor, id)) n FROM events WHERE at > ${before} AND at <= ${since} AND name LIKE 'Design %'`),
    q(`SELECT user_id, created_at FROM designs WHERE kind = 'part' AND created_at > ${since}`),
  ]);
  // The gallery table is made on its first post (cloudflare/gallery.js), so it may not be there yet.
  const posts = await q(`SELECT user_id, created_at FROM gallery WHERE created_at > ${since}`)
    .all()
    .then((r) => r.results)
    .catch(() => []);
  const [hourly, visitorHours, pages, clicks, sources, countries, cities, devices, names, returning, remembered, previous, orderRows, previousOrders, users, recent, designSteps, designViews, designQuotes, designPrevious, savedParts] =
    results.map((r) => r.results);

  const dates = dateList(days);
  const daily = new Map(dates.map((d) => [d, { date: d, visits: 0, pageViews: 0, visitors: 0, quote: 0, sticker: 0, "sticker-request": 0, club: 0, files: 0 }]));
  const heat = { visits: grid(), orders: grid() };
  let pageViews = 0;
  let visits = 0;

  for (const r of hourly) {
    if (r.name !== "Page view") continue;
    const t = local(r.h);
    const day = daily.get(t.date);
    pageViews += r.n;
    visits += r.visits || 0;
    heat.visits[t.weekday][t.hour] += r.visits || 0;
    if (day) {
      day.pageViews += r.n;
      day.visits += r.visits || 0;
    }
  }
  // Distinct remembered visitors per local day.
  const seen = new Map();
  for (const r of visitorHours) {
    const d = local(r.h).date;
    if (!seen.has(d)) seen.set(d, new Set());
    seen.get(d).add(r.visitor);
  }
  for (const [d, set] of seen) if (daily.has(d)) daily.get(d).visitors = set.size;

  const names_ = new Map(users.map((u) => [u.email, u]));
  const customers = new Map();
  let revenue = 0;
  let files = 0;
  const kinds = Object.fromEntries(KINDS.map((k) => [k, 0]));
  const orderPlaces = new Map();
  for (const o of orderRows) {
    const t = local(o.created_at);
    const n = o.files ?? parse(o.images, []).length;
    const day = daily.get(t.date);
    if (day) {
      day[KINDS.includes(o.kind) ? o.kind : "quote"] += 1;
      day.files += n;
    }
    heat.orders[t.weekday][t.hour] += 1;
    kinds[KINDS.includes(o.kind) ? o.kind : "quote"] += 1;
    files += n;
    if (o.status !== "cancelled" && o.total) revenue += Number(o.total) || 0;
    const where = place(o);
    if (where) orderPlaces.set(where, (orderPlaces.get(where) || 0) + 1);

    let c = customers.get(o.email);
    if (!c) {
      c = { email: o.email, name: names_.get(o.email)?.name || null, account: names_.has(o.email), orders: 0, files: 0, total: 0, first: o.created_at, last: o.created_at, places: [], hours: Array(24).fill(0), list: [] };
      customers.set(o.email, c);
    }
    c.orders += 1;
    c.files += n;
    c.total += o.status !== "cancelled" ? Number(o.total) || 0 : 0;
    if (o.created_at < c.first) c.first = o.created_at;
    if (o.created_at > c.last) c.last = o.created_at;
    if (where && !c.places.includes(where)) c.places.push(where);
    c.hours[t.hour] += 1;
    if (c.list.length < 20) c.list.push({ id: o.id, kind: o.kind, title: o.title, status: o.status, at: o.created_at, files: n, total: o.total, place: where });
  }
  const newAccounts = users.filter((u) => u.created_at > new Date(Date.now() - days * 86400000).toISOString().replace("T", " ").slice(0, 19)).length;

  const editor = editorStats({ steps: designSteps, views: designViews, dates, users, admins: admins(env), savedParts, posts });
  editor.quotesSent = designQuotes[0]?.n || 0;
  editor.previous = designPrevious[0]?.n || 0;

  return json({
    days,
    tz: TZ,
    totals: {
      visits,
      pageViews,
      visitors: returning[0]?.visitors || 0,
      returning: returning[0]?.came_back || 0,
      remembered: remembered[0]?.views ? remembered[0].remembered / remembered[0].views : 0,
      orders: orderRows.length,
      kinds,
      files,
      uploaders: [...customers.values()].filter((c) => c.files > 0).length,
      revenue: Math.round(revenue * 100) / 100,
      newAccounts,
    },
    previous: { visits: previous[0]?.visits || 0, pageViews: previous[0]?.views || 0, orders: previousOrders[0]?.n || 0 },
    daily: [...daily.values()],
    heat,
    pages,
    clicks: clicks.map((c) => ({ ...c, label: c.label || c.href || "(no label)" })),
    sources,
    countries,
    cities,
    orderPlaces: [...orderPlaces].map(([where, n]) => ({ where, n })).sort((a, b) => b.n - a.n).slice(0, 15),
    devices,
    events: names,
    customers: [...customers.values()].sort((a, b) => b.last.localeCompare(a.last)),
    recent: recent.map((r) => ({ ...r, detail: parse(r.detail, null), place: place(r) })),
    editor,
  });
}

// How far people get in the part editor. A "person" is one browser for those
// who accepted cookies, else one visit to the editor (a page load): the
// editor's steps carry a run id for that even without cookies. Steps from
// before the run id (or without any id) count as one person each.
export function editorStats({ steps, views, dates, users = [], admins: adminEmails = [], savedParts = [], posts = [] }) {
  const people = new Map(); // who -> { steps: Set, date }
  const tools = new Map(); // name -> { n, people: Set }
  const how = new Map();
  for (const r of steps) {
    const who = r.visitor || r.who || `row-${r.id}`;
    let p = people.get(who);
    if (!p) people.set(who, (p = { steps: new Set(), date: local(r.h).date }));
    p.steps.add(r.name);
    if (r.name === "Design opened") how.set(r.how || "direct", (how.get(r.how || "direct") || 0) + 1);
    if (!NOT_TOOLS.has(r.name)) {
      let t = tools.get(r.name);
      if (!t) tools.set(r.name, (t = { n: 0, people: new Set() }));
      t.n += 1;
      t.people.add(who);
    }
  }
  const reached = (p, names) => !names || names.some((n) => p.steps.has(n));
  const funnel = FUNNEL.map(([key, label, names]) => ({ key, label, people: [...people.values()].filter((p) => reached(p, names)).length }));

  const daily = new Map(dates.map((d) => [d, { date: d, opened: 0, built: 0, views: 0 }]));
  for (const p of people.values()) {
    const day = daily.get(p.date);
    if (!day) continue;
    day.opened += 1;
    if (reached(p, BUILT)) day.built += 1;
  }
  for (const v of views) {
    const day = daily.get(local(v.h).date);
    if (day) day.views += 1;
  }

  // Saved designs and gallery posts straight from their tables, leaving out
  // the admins' own (your testing).
  const adminIds = new Set(users.filter((u) => adminEmails.includes(u.email)).map((u) => u.id));
  const theirs = (rows) => rows.filter((r) => !adminIds.has(r.user_id));
  const saved = theirs(savedParts);
  const posted = theirs(posts);

  return {
    people: people.size,
    pageViews: views.length,
    funnel,
    daily: [...daily.values()],
    tools: [...tools]
      .map(([name, t]) => ({ name: name.replace(/^Design /, ""), n: t.n, people: t.people.size }))
      .sort((a, b) => b.people - a.people || b.n - a.n),
    how: [...how].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n),
    saved: { designs: saved.length, accounts: new Set(saved.map((r) => r.user_id)).size },
    posted: { posts: posted.length, accounts: new Set(posted.map((r) => r.user_id)).size },
  };
}
