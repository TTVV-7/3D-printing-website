// A short copy of an order to the people who hand over pickups at its spot
// (the secrets in api/_pickup.js), e.g. the South Surrey contact.
// Only what they need to know an order is coming: what it is, how many and
// the customer's first name. No email, files or prices.
import { esc, layout, sendMail } from "../api/_mail.js";
import { pickupContacts } from "../api/_pickup.js";
import { deliveryOf } from "./accounts.js";
import { contactNoted, spotLabel, spotNamed } from "../src/lib/pickup.js";

// Copied on every one of these, and where replies go.
const SHOP = "inquiries@printyours.ca";

// Customers sometimes type their email or phone into the description, which
// is what the title is made from.
const withoutContact = (s) =>
  s.replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g, "(email)").replace(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "(phone)");

// The request with your order email's "Remember to forward this" line changed
// when the spot has a contact.
export function notePickupContact(entry) {
  const spot = spotNamed(deliveryOf(entry));
  return pickupContacts(spot).length ? { ...entry, details: contactNoted(entry.details, spot) } : entry;
}

export async function sendPickupCopy(entry) {
  const spot = spotNamed(deliveryOf(entry));
  const to = pickupContacts(spot);
  if (!to.length) return false;
  const what = withoutContact(String(entry.title || "An order").replace(/^\[[^\]]*pickup\]\s*/i, "")).slice(0, 160);
  const first = String(entry.name || "").trim().split(/\s+/)[0].slice(0, 40) || "a customer";
  const qty = Number(entry.quantity) || 1;
  const heading = `New ${spot.name} pickup order`;
  const intro = `${esc(first)} asked to pick up their order in ${esc(spotLabel(spot))}. Tom will let you know when it's printed and when they're coming.`;
  // One email to them and the shop, so both have it and can reply to each other.
  return sendMail({
    to,
    cc: [SHOP],
    replyTo: SHOP,
    subject: `${heading}: ${what.slice(0, 60)}`,
    html: layout({
      heading,
      intro,
      body: `<p style="margin:0;font-size:15px;line-height:1.55"><strong>${esc(what)}</strong>${qty > 1 ? ` × ${qty}` : ""}</p>`,
    }),
    text: `${heading}\n\n${first} asked to pick up their order in ${spotLabel(spot)}.\n${what}${qty > 1 ? ` x ${qty}` : ""}\n\nTom will let you know when it's printed and when they're coming.`,
  });
}
