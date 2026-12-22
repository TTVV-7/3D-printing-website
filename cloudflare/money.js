// Money in and out on the admin Stats tab (src/account/Money.jsx): sales from
// Stripe and e-transfers, against costs typed in on the page.
//
//   GET  /api/account/money                      months, weeks and the ledger (admins only)
//   POST /api/account/money {date, kind, what, cents}   add a row
//   POST /api/account/money {remove: id}                take one out
//
// Kinds: supplies (filament, tents, heaters), printer, cash (a sale paid in
// cash) and missing (a note about costs still to come, with no amount).
import { isAdmin } from "./accounts.js";
import { ensureTable as ensureTransfers } from "./etransfers.js";
import { stripePayments } from "./stripe-payments.js";
import { byMonth, salesByWeek } from "../src/lib/money.js";

const KINDS = ["supplies", "printer", "cash", "missing"];
const MAX_CENTS = 10_000_000;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

let ready;
function ensureTable(env) {
  ready ??= env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS ledger (id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, cents INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  )
    .run()
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

export const realDate = (s) => /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export async function money(request, env) {
  if (!env.DB) return json({ error: "No database bound (DB)" }, 503);
  if (!(await isAdmin(request, env))) return json({ error: "Not found" }, 404);
  await Promise.all([ensureTable(env), ensureTransfers(env)]);

  if (request.method === "POST") {
    const body = (await request.json().catch(() => null)) || {};
    if (body.remove) {
      const row = await env.DB.prepare("DELETE FROM ledger WHERE id = ? RETURNING id").bind(String(body.remove)).first();
      return row ? json({ ok: true }) : json({ error: "That's already gone" }, 404);
    }
    const { date, kind } = body;
    const what = String(body.what || "").trim().slice(0, 200);
    const cents = kind === "missing" ? 0 : body.cents;
    if (!KINDS.includes(kind)) return json({ error: "Pick what kind it is" }, 400);
    if (!realDate(String(date))) return json({ error: "Pick a date" }, 400);
    if (!what) return json({ error: "Say what it was" }, 400);
    if (kind !== "missing" && !(Number.isInteger(cents) && cents > 0 && cents <= MAX_CENTS)) return json({ error: "Enter an amount over $0" }, 400);
    await env.DB.prepare("INSERT INTO ledger (id, date, kind, what, cents) VALUES (?, ?, ?, ?, ?)").bind(crypto.randomUUID(), date, kind, what, cents).run();
    return json({ ok: true });
  }
  if (request.method !== "GET") return json({ error: "GET or POST" }, 405);

  const [[transfers, ledger], stripe] = await Promise.all([
    env.DB.batch([
      env.DB.prepare("SELECT at, cents FROM etransfers WHERE kind = 'sale'"),
      env.DB.prepare("SELECT id, date, kind, what, cents FROM ledger ORDER BY date DESC, created_at DESC"),
    ]),
    stripePayments(env).then(
      (payments) => ({ payments }),
      (err) => ({ payments: [], error: err.message }),
    ),
  ]);
  const all = { payments: [...stripe.payments, ...transfers.results], entries: ledger.results };
  return json({
    months: byMonth(all),
    weeks: salesByWeek(all),
    ledger: ledger.results,
    stripeError: stripe.error,
  });
}
