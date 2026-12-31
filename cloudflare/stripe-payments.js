// Printyours.ca's Stripe payments, for the sales total on the admin Stats tab
// (cloudflare/etransfers.js). Only ever reads from Stripe.
import { readCharges } from "../src/lib/stripe-payments.js";

// From Printyours.ca's account id (acct_1URyUuCCF7Aav64m). Tom has another
// Stripe account for a different business, which doesn't belong in here.
const ACCOUNT = "CCF7Aav64m";
const FRESH_MS = 5 * 60 * 1000;
const MAX_PAGES = 20;

let cache;

export async function stripePayments(env) {
  if (cache && Date.now() - cache.at < FRESH_MS) return cache.payments;
  // The names the checkout uses (api/_stripe.js, SECRET_ALIASES in worker.js).
  const key = env.STRIPE_SECRET_KEY || env.STRIPE_PRODUCTION || env.Stripe_Claude;
  if (!key) throw new Error("no Stripe key is set");

  const charges = [];
  let after = "";
  for (let n = 0; ; n++) {
    if (n === MAX_PAGES) throw new Error("more payments than it can read");
    const page = (extra) => fetch(`https://api.stripe.com/v1/charges?limit=100${extra}${after}`, { headers: { authorization: `Bearer ${key}` } });
    // The balance is only needed for payments in another currency; a
    // restricted key may not be allowed to read it.
    let r = await page("&expand[]=data.balance_transaction");
    if (r.status === 403) r = await page("");
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error("stripe payments:", r.status, body.error?.code || body.error?.type);
      throw new Error(r.status === 401 || r.status === 403 ? "the site's Stripe key isn't allowed to read payments" : `Stripe answered ${r.status}`);
    }
    charges.push(...body.data);
    if (!body.has_more) break;
    after = `&starting_after=${body.data.at(-1).id}`;
  }
  if (charges.length && !charges.some((c) => c.id.includes(ACCOUNT))) throw new Error("the site's Stripe key belongs to another account");

  const payments = readCharges(charges, ACCOUNT);
  cache = { at: Date.now(), payments };
  return payments;
}
