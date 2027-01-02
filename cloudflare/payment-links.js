// Stripe payment links for quotes, made on the admin orders list
// (src/account/PayLink.jsx). One link can cover several of a customer's
// requests. Nothing here emails anyone: the admin copies the link.
//
//   GET    /api/account/payment-links      the links made so far (admins only)
//   POST   /api/account/payment-links      make one {lines: [{id, name, cents}],
//                                          shipping, pst}: cents, and true/false
//   DELETE /api/account/payment-links?id=  turn one off
//
// A link works once. Whether it's been paid is asked of Stripe each time the
// list is opened, so there's no webhook to set up; the requests on a paid link
// are then marked Paid. Links made with the test key (any address but
// printyours.ca) never touch an order.
import { stripe, stripeKey } from "../api/_stripe.js";
import { billable, pstLabel, readLink } from "../src/lib/payLink.js";
import { isAdmin } from "./accounts.js";

const CHECK_AT_ONCE = 20;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

let ready;
function ensureTable(env) {
  ready ??= env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS payment_links (id TEXT PRIMARY KEY, url TEXT NOT NULL, email TEXT NOT NULL, orders TEXT NOT NULL, cents INTEGER NOT NULL, pst_cents INTEGER NOT NULL, live INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')), checked_at TEXT, paid_at TEXT)`,
  )
    .run()
    .catch((err) => {
      ready = undefined;
      throw err;
    });
  return ready;
}

const linkOut = ({ id, url, email, orders, cents, pst_cents, status, created_at, paid_at, live }) => ({
  id, url, email, orders: JSON.parse(orders), cents, pst: pst_cents, status, created_at, paid_at, test: !live,
});

// What to tell Tom when Stripe says no.
function problem(err) {
  console.error("payment links:", err.type, err.code, err.message);
  if (err.type === "StripePermissionError" || err.statusCode === 403) {
    return "The site's Stripe key isn't allowed to make payment links. In Stripe, open Developers, API keys, edit the site's key and give it write access to Payment Links, Products, Prices and Checkout Sessions.";
  }
  if (err.statusCode === 401) return "Stripe didn't accept the site's key";
  return "Stripe didn't answer. Try again in a minute.";
}

// "paid", "pending" (sent, but the bank hasn't confirmed it) or null.
async function paymentOn(client, id) {
  const { data } = await client.checkout.sessions.list({ payment_link: id, status: "complete", limit: 10 });
  if (data.some((s) => s.payment_status === "paid")) return "paid";
  if (!data.length) return null;
  // A bank payment can still fall through after it's sent.
  const unsettled = await Promise.all(data.map((s) => client.paymentIntents.retrieve(typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id)));
  return unsettled.some((p) => p.status === "processing") ? "pending" : null;
}

async function markPaid(env, link) {
  await env.DB.batch([
    env.DB.prepare("UPDATE payment_links SET status = 'paid', paid_at = datetime('now') WHERE id = ? AND status != 'paid'").bind(link.id),
    // Only ones still waiting on payment: one already printing stays there.
    ...(link.live
      ? JSON.parse(link.orders).map((id) => env.DB.prepare("UPDATE orders SET status = 'paid', updated_at = datetime('now') WHERE id = ? AND status IN ('received', 'quoted')").bind(id))
      : []),
  ]);
}

// Asks Stripe about the links still open, the longest unchecked first.
async function checkOpen(env, client, live) {
  const { results } = await env.DB.prepare(`SELECT * FROM payment_links WHERE status = 'open' AND live = ? ORDER BY checked_at LIMIT ${CHECK_AT_ONCE}`).bind(live).all();
  const found = await Promise.all(results.map(async (link) => ({ link, paid: await paymentOn(client, link.id) })));
  for (const { link, paid } of found) {
    if (paid === "paid") await markPaid(env, link);
    else await env.DB.prepare("UPDATE payment_links SET checked_at = datetime('now') WHERE id = ?").bind(link.id).run();
  }
  return found.some((f) => f.paid === "paid");
}

// Turns a link off, and any checkout page already open from it. Returns
// what stopped it, or null once it's off.
async function turnOff(env, client, link) {
  await client.paymentLinks.update(link.id, { active: false });
  const { data } = await client.checkout.sessions.list({ payment_link: link.id, status: "open", limit: 100 });
  // One that was just finished can't be expired; the check below sees it.
  await Promise.all(data.map((s) => client.checkout.sessions.expire(s.id).catch(() => {})));
  const paid = await paymentOn(client, link.id);
  if (paid === "paid") {
    await markPaid(env, link);
    return "That link has just been paid";
  }
  if (paid === "pending") return "A bank payment on that link is still going through";
  await env.DB.prepare("UPDATE payment_links SET status = 'off' WHERE id = ?").bind(link.id).run();
  return null;
}

async function create(request, env, client, live) {
  const asked = readLink(await request.json().catch(() => null));
  if (asked.error) return json({ error: asked.error }, 400);
  const ids = asked.lines.map((l) => l.id);
  const { results: orders } = await env.DB.prepare(`SELECT id, email, kind, status FROM orders WHERE id IN (${ids.map(() => "?").join(", ")})`).bind(...ids).all();
  if (orders.length !== ids.length) return json({ error: "One of those requests is gone. Reload the page." }, 404);
  if (new Set(orders.map((o) => o.email)).size > 1) return json({ error: "Those requests are from different people" }, 400);

  const { email } = orders[0];
  const earlier = (await env.DB.prepare("SELECT * FROM payment_links WHERE email = ? AND live = ? AND status != 'off'").bind(email, live).all()).results;
  if (orders.some((o) => !billable(o, earlier.map(linkOut)))) return json({ error: "One of those requests is already paid or cancelled. Reload the page." }, 409);

  // The same request on two working links could be paid twice.
  for (const old of earlier) {
    if (old.status !== "open" || !JSON.parse(old.orders).some((id) => ids.includes(id))) continue;
    const stopped = await turnOff(env, client, old);
    if (stopped) return json({ error: `${stopped}, so no new one was made. Reload the page.` }, 409);
  }

  const line = (name, cents) => ({ quantity: 1, price_data: { currency: "cad", unit_amount: cents, product_data: { name } } });
  const about = { kind: "quote", orders: ids.join(",").slice(0, 500), pst_cents: String(asked.pst) };
  const made = await client.paymentLinks.create({
    line_items: [
      ...asked.lines.map((l) => line(l.name, l.cents)),
      ...(asked.shipping ? [line("Shipping", asked.shipping)] : []),
      ...(asked.pst ? [line(pstLabel(), asked.pst)] : []),
    ],
    restrictions: { completed_sessions: { limit: 1 } },
    inactive_message: "This link has been paid or replaced. Questions? Write to hello@printyours.ca.",
    after_completion: { type: "hosted_confirmation", hosted_confirmation: { custom_message: "Thank you! Your payment went through. I'll be in touch about your order." } },
    metadata: about,
    payment_intent_data: { metadata: about, description: `Print Yours: ${asked.lines.map((l) => l.name).join("; ")}`.slice(0, 500) },
  });
  const url = `${made.url}?prefilled_email=${encodeURIComponent(email)}`;
  try {
    await env.DB.prepare("INSERT INTO payment_links (id, url, email, orders, cents, pst_cents, live) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(made.id, url, email, JSON.stringify(ids), asked.total, asked.pst, live).run();
  } catch (err) {
    // A link nobody can see mustn't stay payable.
    await client.paymentLinks.update(made.id, { active: false }).catch(() => {});
    throw err;
  }
  return json({ ok: true, url });
}

export async function paymentLinks(request, env) {
  // Both read the key for this request's address, so before anything waits.
  const key = stripeKey();
  const client = key ? stripe() : null;
  const live = /_live_/.test(key || "") ? 1 : 0;

  if (!env.DB) return json({ error: "No database bound (DB)" }, 503);
  if (!(await isAdmin(request, env))) return json({ error: "Not found" }, 404);
  if (!client) return json({ error: "Payments are not set up yet" }, 503);
  await ensureTable(env);

  if (request.method === "GET") {
    let changed = false, error;
    try {
      changed = await checkOpen(env, client, live);
    } catch (err) {
      // The links still show; only whether they're paid is in doubt.
      problem(err);
      error = "Couldn't check with Stripe which links are paid. Reload to try again.";
    }
    const { results } = await env.DB.prepare("SELECT * FROM payment_links WHERE status != 'off' AND live = ? ORDER BY created_at DESC LIMIT 500").bind(live).all();
    return json({ links: results.map(linkOut), changed, error });
  }
  try {
    if (request.method === "POST") return await create(request, env, client, live);
    if (request.method === "DELETE") {
      const link = await env.DB.prepare("SELECT * FROM payment_links WHERE id = ? AND live = ? AND status = 'open'").bind(new URL(request.url).searchParams.get("id") || "", live).first();
      if (!link) return json({ error: "That link is already off or paid" }, 404);
      const stopped = await turnOff(env, client, link);
      return stopped ? json({ error: stopped }, 409) : json({ ok: true });
    }
  } catch (err) {
    return json({ error: problem(err) }, 502);
  }
  return json({ error: "GET, POST or DELETE" }, 405);
}
