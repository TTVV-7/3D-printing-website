// Filament and printers on the admin Stats tab (src/account/Shop.jsx).
//
//   GET  /api/account/shop            both lists (admins only)
//   POST /api/account/shop, one of:
//     {addFilament: {date, brand, material, variety, colour, grams, spools}}
//     {removeFilament: id}
//     {count: key, left: grams}       what's left of one kind now
//     {savePrinter: {id?, name, ordered, arrived}}   adds one without an id
//     {removePrinter: id}
import { isAdmin } from "./accounts.js";
import { realDate } from "./money.js";
import { stock } from "../src/lib/shop.js";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
const text = (v, max = 60) => String(v ?? "").trim().slice(0, max);
const whole = (n, max) => Number.isInteger(n) && n > 0 && n <= max;

let ready;
function ensureTables(env) {
  ready ??= env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS filament (id TEXT PRIMARY KEY, date TEXT NOT NULL, brand TEXT NOT NULL, material TEXT NOT NULL, variety TEXT NOT NULL DEFAULT '', colour TEXT NOT NULL DEFAULT '', grams INTEGER NOT NULL, spools INTEGER NOT NULL)`,
    ),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS filament_used (key TEXT PRIMARY KEY, grams INTEGER NOT NULL, counted TEXT NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS printers (id TEXT PRIMARY KEY, name TEXT NOT NULL, ordered TEXT, arrived TEXT)`),
  ]).catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}

// Each action answers with an error to show, or nothing when it worked.
const actions = {
  async addFilament(env, f) {
    const row = { date: text(f?.date), brand: text(f?.brand), material: text(f?.material), variety: text(f?.variety), colour: text(f?.colour), grams: f?.grams, spools: f?.spools };
    if (!realDate(row.date)) return "Pick a date";
    if (!row.brand || !row.material) return "Fill in the brand and material";
    if (!whole(row.grams, 25_000)) return "Enter the spool's weight in grams";
    if (!whole(row.spools, 500)) return "Enter how many spools";
    await env.DB.prepare("INSERT INTO filament (id, date, brand, material, variety, colour, grams, spools) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), row.date, row.brand, row.material, row.variety, row.colour, row.grams, row.spools)
      .run();
  },
  async removeFilament(env, id) {
    const row = await env.DB.prepare("DELETE FROM filament WHERE id = ? RETURNING id").bind(String(id)).first();
    if (!row) return "That's already gone";
  },
  async count(env, key, { left }) {
    const { results } = await env.DB.prepare("SELECT brand, material, variety, colour, grams, spools FROM filament").all();
    const kind = stock(results, []).find((k) => k.key === key);
    if (!kind) return "That filament isn't in the list any more";
    if (!Number.isFinite(left) || left < 0) return "Enter how many spools are left";
    if (left > kind.bought) return "That's more than was bought. Add the missing spools first.";
    await env.DB.prepare("INSERT INTO filament_used (key, grams, counted) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET grams = ?2, counted = ?3")
      .bind(kind.key, Math.round(kind.bought - left), today())
      .run();
  },
  async savePrinter(env, p) {
    const name = text(p?.name, 80);
    if (!name) return "Name the printer";
    for (const d of [p.ordered, p.arrived]) if (d && !realDate(String(d))) return "Pick a date";
    const row = await env.DB.prepare(
      p.id ? "UPDATE printers SET name = ?2, ordered = ?3, arrived = ?4 WHERE id = ?1 RETURNING id" : "INSERT INTO printers (id, name, ordered, arrived) VALUES (?1, ?2, ?3, ?4) RETURNING id",
    )
      .bind(p.id ? String(p.id) : crypto.randomUUID(), name, p.ordered || null, p.arrived || null)
      .first();
    if (!row) return "That printer isn't in the list any more";
  },
  async removePrinter(env, id) {
    const row = await env.DB.prepare("DELETE FROM printers WHERE id = ? RETURNING id").bind(String(id)).first();
    if (!row) return "That's already gone";
  },
};

export async function shop(request, env) {
  if (!env.DB) return json({ error: "No database bound (DB)" }, 503);
  if (!(await isAdmin(request, env))) return json({ error: "Not found" }, 404);
  await ensureTables(env);

  if (request.method === "POST") {
    const body = (await request.json().catch(() => null)) || {};
    const name = Object.keys(actions).find((a) => Object.hasOwn(body, a));
    if (!name) return json({ error: "Nothing to change" }, 400);
    const error = await actions[name](env, body[name], body);
    return error ? json({ error }, 400) : json({ ok: true });
  }
  if (request.method !== "GET") return json({ error: "GET or POST" }, 405);

  const [bought, used, printers] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM filament ORDER BY date DESC, brand, colour"),
    env.DB.prepare("SELECT * FROM filament_used"),
    env.DB.prepare("SELECT * FROM printers ORDER BY coalesce(arrived, '9999'), ordered, name"),
  ]);
  return json({ stock: stock(bought.results, used.results), bought: bought.results, printers: printers.results, today: today() });
}
