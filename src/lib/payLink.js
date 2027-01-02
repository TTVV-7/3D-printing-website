// Payment links for quotes: one Stripe link for one or more of a customer's
// requests, with PST on top. The admin panel (src/account/PayLink.jsx) and the
// Worker (cloudflare/payment-links.js) both add it up here, in cents.
import { salesTax } from "../../site.config.js";
import { zoneOf } from "../stickers/shipping.js";

export const MAX_LINES = 15; // Stripe takes 20 on a link; shipping and PST are two
const MAX_CENTS = 1_000_000; // $10,000 a line: more is a typo
const MIN_TOTAL = 50; // the least Stripe will charge

// "12.5" or "$1,200" as typed, in cents. Null when it isn't an amount.
export function toCents(typed) {
  const s = String(typed ?? "").replace(/[$,\s]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}

// Goods mailed outside BC don't get BC PST (PST bulletin 302); picked up or
// mailed in BC they do, shipping included. An order that doesn't say where
// it's going counts as BC, which is the safe way to be wrong.
export function leavesBC(delivery) {
  const postal = /^Ship to ([A-Z]\d[A-Z] ?\d[A-Z]\d)/i.exec(delivery || "")?.[1];
  return Boolean(postal) && !["local", "bc"].includes(zoneOf(postal)?.key);
}

// What a request can be billed at to start with: its price and how sure it is.
export function startingPrice(order) {
  const cents = Number(order.total) > 0 ? Math.round(Number(order.total) * 100) : null;
  const details = order.request?.details || "";
  return { cents, sure: cents == null ? "none" : /^Firm price given:/m.test(details) ? "firm" : order.kind === "quote" ? "estimate" : "set" };
}

// The flat shipping the form showed on a request, in cents, or 0.
export const shippingShown = (order) => toCents(/^Delivery: Ship to [^:\n]*: \$(\d+(?:\.\d{1,2})?) flat/m.exec(order.request?.details || "")?.[1]) || 0;

// What the customer reads for a request. Titles start as their own message.
export const lineName = (order) =>
  String(order.title || "")
    .replace(/^\[[^\]]*pickup\]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "3D printing";

// Whether a request can still be billed: not a sticker order (paid as it's
// placed), cancelled, or paid already. `links` are the payment links so far.
export const billable = (order, links = []) =>
  order.kind !== "sticker" && order.status !== "cancelled" && order.status !== "paid" && !links.some((l) => l.status === "paid" && l.orders.includes(order.id));

// { subtotal, pst, total } for lines of { cents }, all in cents. PST is worked
// out once on everything, so it's never off by a cent per line.
export function addUp(lines, shipping, pst) {
  const subtotal = lines.reduce((sum, l) => sum + l.cents, 0) + shipping;
  const tax = pst ? Math.round(subtotal * salesTax.pstRate) : 0;
  return { subtotal, pst: tax, total: subtotal + tax };
}

// The panel's request, checked. Returns { error } or { lines, shipping, pst, ... }.
export function readLink(body) {
  const list = Array.isArray(body?.lines) ? body.lines : [];
  if (!list.length) return { error: "Pick at least one request" };
  if (list.length > MAX_LINES) return { error: `${MAX_LINES} requests at most on one link` };
  const lines = list.map((l) => ({ id: String(l?.id || ""), name: String(l?.name || "").replace(/\s+/g, " ").trim().slice(0, 120), cents: l?.cents }));
  if (new Set(lines.map((l) => l.id)).size !== lines.length || lines.some((l) => !l.id)) return { error: "The same request is on there twice" };
  if (lines.some((l) => !l.name)) return { error: "Every line needs a name" };
  const ok = (c, min) => Number.isInteger(c) && c >= min && c <= MAX_CENTS;
  if (lines.some((l) => !ok(l.cents, 1))) return { error: "Every line needs a price, up to $10,000" };
  const shipping = body.shipping ?? 0;
  if (!ok(shipping, 0)) return { error: "That shipping price doesn't look right" };
  if (typeof body.pst !== "boolean") return { error: "Say whether to add PST" };
  const sums = addUp(lines, shipping, body.pst);
  if (sums.total < MIN_TOTAL) return { error: "Stripe can't charge less than $0.50" };
  return { lines, shipping, charged: body.pst, ...sums };
}

const percent = () => `${+(salesTax.pstRate * 100).toFixed(3)}%`;
export const pstLabel = () => `BC PST (${percent()})${salesTax.pstNumber ? `, no. ${salesTax.pstNumber}` : ""}`;
