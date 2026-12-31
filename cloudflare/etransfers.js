// Sales in the admin Stats tab (src/account/Sales.jsx): Interac e-transfers,
// plus the Stripe payments read by cloudflare/stripe-payments.js.
//
// How e-transfers get here: a Gmail filter forwards Interac's "You've received..."
// emails to a private address on printyours.ca, and a Cloudflare Email Routing
// rule hands that address to this Worker (receiveEmail). The address isn't in
// this repo; anyone who has it could file a made-up payment.
//
//   GET  /api/account/etransfers?days=30   both lists and totals (admins only)
//   POST /api/account/etransfers {id, kind}  sort one: sale, other or new
//
// Only transfers sorted as "sale" count. A new one is sorted the way the
// sender's last one was; the first from anyone waits as "new".
import PostalMime from "postal-mime";
import { isAdmin } from "./accounts.js";
import { stripePayments } from "./stripe-payments.js";
import { readDeposit } from "../src/lib/interac.js";
import { site } from "../site.config.js";

const RANGES = [7, 30, 90, 365];
const KINDS = ["sale", "other", "new"];
// Gmail emails this one the code that turns forwarding on.
const GMAIL_CONFIRM = "forwarding-noreply@google.com";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

let ready;
export function ensureTable(env) {
  ready ??= env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS etransfers (id TEXT PRIMARY KEY, at TEXT NOT NULL, name TEXT NOT NULL, cents INTEGER NOT NULL, message TEXT, kind TEXT NOT NULL DEFAULT 'new')`,
  )
    .run()
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

export async function receiveEmail(message, env) {
  const mail = await PostalMime.parse(message.raw);
  const from = mail.from?.address?.toLowerCase();
  if (from === GMAIL_CONFIRM) return message.forward(site.admins[0]);

  const deposit = readDeposit({ from, subject: mail.subject, text: mail.text, html: mail.html });
  if (!deposit) return console.log("etransfers: skipped an email that isn't a deposit");
  const sent = new Date(mail.date || NaN);
  const at = (Number.isNaN(sent.getTime()) || sent > new Date() ? new Date() : sent).toISOString().slice(0, 19).replace("T", " ");
  await ensureTable(env);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO etransfers (id, at, name, cents, message, kind)
     VALUES (?1, ?2, ?3, ?4, ?5, COALESCE((SELECT kind FROM etransfers WHERE name = ?3 COLLATE NOCASE AND kind != 'new' ORDER BY at DESC LIMIT 1), 'new'))`,
  )
    .bind(deposit.reference || mail.messageId || crypto.randomUUID(), at, deposit.name, deposit.cents, deposit.message)
    .run();
}

export async function etransfers(request, env) {
  if (!env.DB) return json({ error: "No database bound (DB)" }, 503);
  if (!(await isAdmin(request, env))) return json({ error: "Not found" }, 404);
  await ensureTable(env);

  if (request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (!KINDS.includes(body?.kind)) return json({ error: "Unknown kind" }, 400);
    const row = await env.DB.prepare("UPDATE etransfers SET kind = ? WHERE id = ? RETURNING name").bind(body.kind, String(body.id || "")).first();
    if (!row) return json({ error: "No such e-transfer" }, 404);
    // The rest of what this person sent, if it hasn't been sorted yet.
    if (body.kind !== "new") {
      await env.DB.prepare("UPDATE etransfers SET kind = ? WHERE name = ? COLLATE NOCASE AND kind = 'new'").bind(body.kind, row.name).run();
    }
    return json({ ok: true });
  }
  if (request.method !== "GET") return json({ error: "GET or POST" }, 405);

  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = RANGES.includes(asked) ? asked : 30;
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19).replace("T", " ");
  const [[list, all], stripe] = await Promise.all([
    env.DB.batch([
      env.DB.prepare(`SELECT id, at, name, cents, message, kind FROM etransfers WHERE at > datetime('now', '-${days} days') OR kind = 'new' ORDER BY at DESC LIMIT 2000`),
      env.DB.prepare("SELECT COALESCE(SUM(cents), 0) cents, MIN(at) first FROM etransfers WHERE kind = 'sale'"),
    ]),
    // Stripe being down shouldn't hide the e-transfers.
    stripePayments(env).then(
      (payments) => ({ payments }),
      (err) => ({ payments: [], error: err.message }),
    ),
  ]);
  const paid = stripe.payments;
  return json({
    days,
    list: list.results,
    stripe: paid.filter((p) => p.at > since),
    stripeError: stripe.error,
    allTime: {
      etransfers: all.results[0].cents,
      stripe: paid.reduce((s, p) => s + p.cents, 0),
      first: [all.results[0].first, ...paid.map((p) => p.at)].filter(Boolean).sort()[0] || null,
    },
  });
}
