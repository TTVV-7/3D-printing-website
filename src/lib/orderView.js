// An order as a look-only viewer sees it (ORDER_VIEWERS in
// cloudflare/accounts.js): what to make, for whom (first name) and where it's
// going. Built up field by field, so anything added to orders later stays
// hidden until it's added here. Never prices, emails, phones, addresses, your
// notes to the customer or tracking numbers.
import { SPOTS, spotNamed, withoutBanner } from "./pickup.js";

// Customers sometimes type their email or phone into the description, which
// is what the title is made from.
export const withoutContact = (s) =>
  s.replace(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/g, "(email)").replace(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "(phone)");

const withoutPrices = (s) => s.replace(/(?:CAD?|US|C)?\s?\$\s?\d[\d,]*(?:\.\d+)?(?:\s?CAD\b)?/gi, " (price)").replace(/^ /, "");

// Links are left alone: a run of digits in one isn't a phone number.
const clean = (s) =>
  String(s || "")
    .split(/(https?:\/\/\S+)/)
    .map((part, i) => (i % 2 ? part : withoutPrices(withoutContact(part))))
    .join("")
    .trim();

// Lines the site adds for Tom (cloudflare/firm-price.js, api/_sticker-order.js).
const FOR_TOM = /^\s*(Firm price given:|CHECK THE PRICE:|To print: with the Sticker Printer app|It opens on the right label size|open (in|the original in) Sticker Printer:|Customer:|Phone:|Ship to:|Total held:|Would have cost:)/;

export function viewerDetails(details, kind) {
  let text = String(details || "");
  for (const spot of SPOTS) text = withoutBanner(text, spot);
  // Everything from the site's own "Delivery: ..." line on: on sticker orders
  // that's the address, phone and total. It's the last such line, so one the
  // customer typed themselves stays.
  const end = text.search(/^Delivery: (?![\s\S]*^Delivery: )/m);
  if (end >= 0) text = text.slice(0, end);
  // Sticker orders open with how it was paid; the designs start here.
  if (/^sticker/.test(kind || "")) text = text.slice(Math.max(0, text.search(/^\d+ designs?, \d+ stickers:/m)));
  return clean(text.split("\n").filter((line) => !FOR_TOM.test(line)).join("\n").replace(/\n{3,}/g, "\n\n")) || null;
}

// Where it goes, without the postal code: "Pickup in Burnaby", "Shipping".
const viewerDelivery = (delivery) => {
  if (!delivery) return null;
  const spot = spotNamed(delivery);
  return spot ? `Pickup in ${spot.name}` : /^pickup/i.test(delivery) ? "Pickup" : "Shipping";
};

// `o` is an order as an admin gets it (adminOrderOut in cloudflare/accounts.js).
export function viewerOrder(o) {
  const r = o.request;
  return {
    id: o.id,
    kind: o.kind,
    title: clean(String(o.title || "").replace(/^\[[^\]]*pickup\]\s*/i, "")),
    status: o.status,
    statusName: o.statusName,
    quantity: o.quantity,
    thumbnail: o.thumbnail,
    images: o.images,
    files: o.files,
    created_at: o.created_at,
    updated_at: o.updated_at,
    request: r && {
      name: clean(String(r.name || "").trim().split(/\s+/)[0].slice(0, 40)) || null,
      details: viewerDetails(r.details, o.kind),
      url: r.url,
      material: r.material,
      quality: r.quality,
      deadline: r.deadline,
      delivery: viewerDelivery(r.delivery),
      files: r.files,
    },
  };
}

// What a viewer gets of the Stats tab (cloudflare/stats.js): counts only. No
// quoted value, no customers, and no activity list (its details can hold
// prices and follow one person around). Listed one by one, so anything added
// to the stats later stays hidden until it's added here.
export function viewerStats(s) {
  const { visits, pageViews, visitors, returning, remembered, orders, kinds, files, uploaders, newAccounts } = s.totals;
  return {
    days: s.days,
    tz: s.tz,
    totals: { visits, pageViews, visitors, returning, remembered, orders, kinds, files, uploaders, newAccounts },
    previous: s.previous,
    daily: s.daily,
    heat: s.heat,
    pages: s.pages,
    // A checkout button's label can hold what someone was about to pay.
    clicks: s.clicks.map((c) => ({ ...c, label: String(c.label).replace(/\$\s?\d[\d,.]*/g, "$…") })),
    sources: s.sources,
    countries: s.countries,
    cities: s.cities,
    orderPlaces: s.orderPlaces,
    devices: s.devices,
    events: s.events,
  };
}
