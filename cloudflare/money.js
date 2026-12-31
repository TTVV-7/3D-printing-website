// Money in and out on the admin Stats tab (src/account/Money.jsx): sales from
// Stripe and e-transfers, against costs typed in on the page.
//
//   GET  /api/account/money                      months, weeks and the ledger (admins only)
//   POST /api/account/money {date, kind, what, cents}   add a row
//   POST /api/account/money {remove: id}                take one out
//   POST /api/account/money {..., monthly: true}        a cost that repeats every month from that date
//   POST /api/account/money {monthly: id, cents}        change what it costs from the next one on
//   POST /api/account/money {stop: id}                  stop it repeating (rows already added stay)
//
// Kinds: supplies (filament, tents, heaters), printer, other (rent, wifi,
// paying people), cash (a sale paid in cash) and missing (a note about costs still to come, with no amount).
import { isAdmin } from "./accounts.js";
import { ensureTable as ensureTransfers } from "./etransfers.js";
import { stripePayments } from "./stripe-payments.js";
import { byMonth, monthlyDue, salesByWeek } from "../src/lib/money.js";

const KINDS = ["supplies", "printer", "other", "cash", "missing"];
const MAX_CENTS = 10_000_000;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

let ready;
function ensureTable(env) {
  ready ??= env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS ledger (id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, what TEXT NOT NULL, cents INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS monthly (id TEXT PRIMARY KEY, kind TEXT NOT NULL, what TEXT NOT NULL, cents INTEGER NOT NULL, day INTEGER NOT NULL, next TEXT NOT NULL)`,
    ),
  ])
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

// Adds the monthly costs that have come due since the page was last opened. The
// month moves on in the same batch, so a row Tom removes doesn't come back.
async function addMonthly(env) {
  const { results } = await env.DB.prepare("SELECT * FROM monthly").all();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
  const { rows, moved } = monthlyDue(results, today);
  if (!rows.length) return;
  const starts = new Map(moved.map((m) => [m.id, m.from]));
  const owner = (row) => row.id.slice(0, -8); // the id without its "-YYYY-MM"
  await env.DB.batch([
    // Only while the item is still on the month just read: if another tab got
    // here first, or it was stopped, this adds nothing.
    ...rows.map((r) =>
      env.DB.prepare("INSERT OR IGNORE INTO ledger (id, date, kind, what, cents) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM monthly WHERE id = ? AND next = ?)").bind(
        r.id, r.date, r.kind, r.what, r.cents, owner(r), starts.get(owner(r)),
      ),
    ),
    ...moved.map((m) => env.DB.prepare("UPDATE monthly SET next = ? WHERE id = ? AND next = ?").bind(m.next, m.id, m.from)),
  ]);
}

const okCents = (cents) => Number.isInteger(cents) && cents > 0 && cents <= MAX_CENTS;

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
    if (body.stop) {
      const row = await env.DB.prepare("DELETE FROM monthly WHERE id = ? RETURNING id").bind(String(body.stop)).first();
      return row ? json({ ok: true }) : json({ error: "That's already stopped" }, 404);
    }
    if (typeof body.monthly === "string") {
      if (!okCents(body.cents)) return json({ error: "Enter an amount over $0" }, 400);
      const row = await env.DB.prepare("UPDATE monthly SET cents = ? WHERE id = ? RETURNING id").bind(body.cents, body.monthly).first();
      return row ? json({ ok: true }) : json({ error: "That one has stopped" }, 404);
    }
    const { date, kind } = body;
    const what = String(body.what || "").trim().slice(0, 200);
    const cents = kind === "missing" ? 0 : body.cents;
    if (!KINDS.includes(kind)) return json({ error: "Pick what kind it is" }, 400);
    if (!realDate(String(date))) return json({ error: "Pick a date" }, 400);
    if (!what) return json({ error: "Say what it was" }, 400);
    if (kind !== "missing" && !okCents(cents)) return json({ error: "Enter an amount over $0" }, 400);
    if (body.monthly === true) {
      if (kind === "cash" || kind === "missing") return json({ error: "Only a cost can repeat every month" }, 400);
      // A year back at most, so a mistyped date can't add years of rows.
      if (Date.now() - Date.parse(date) > 366 * 86400000) return json({ error: "Pick a start date in the last year" }, 400);
      await env.DB.prepare("INSERT INTO monthly (id, kind, what, cents, day, next) VALUES (?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), kind, what, cents, Number(date.slice(8)), date.slice(0, 7)).run();
      return json({ ok: true });
    }
    await env.DB.prepare("INSERT INTO ledger (id, date, kind, what, cents) VALUES (?, ?, ?, ?, ?)").bind(crypto.randomUUID(), date, kind, what, cents).run();
    return json({ ok: true });
  }
  if (request.method !== "GET") return json({ error: "GET or POST" }, 405);

  await addMonthly(env);
  const [[transfers, ledger, monthly], stripe] = await Promise.all([
    env.DB.batch([
      env.DB.prepare("SELECT at, cents FROM etransfers WHERE kind = 'sale'"),
      env.DB.prepare("SELECT id, date, kind, what, cents FROM ledger ORDER BY date DESC, created_at DESC"),
      env.DB.prepare("SELECT id, kind, what, cents, day, next FROM monthly ORDER BY cents DESC"),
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
    monthly: monthly.results,
    stripeError: stripe.error,
  });
}
