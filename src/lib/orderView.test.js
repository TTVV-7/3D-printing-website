import test from "node:test";
import assert from "node:assert/strict";
import { viewerDetails, viewerOrder, viewerStats } from "./orderView.js";

const order = {
  id: "abc", email: "owen.sample@example.com", kind: "quote", title: "[Burnaby pickup] Stove knob, call 604-555-0123 or owen.sample@example.com",
  status: "quoted", statusName: "Quote sent", quantity: 2, total: 41.5, thumbnail: "/t.png", images: [], files: 1, note: "Your price is $41.50",
  tracking: "TRACK123", country: "CA", region: "BC", city: "Sampleville", created_at: "2026-12-01 10:00:00", updated_at: "2026-12-02 10:00:00",
  secret_added_later: "hush",
  request: {
    name: "Owen Sampleson", material: "PETG", quality: null, deadline: "2027-01-02", url: null, delivery: "Ship to V5K 0A1", files: [{ name: "knob.stl", path: "/api/x" }], extra: "hush",
    details: "Firm price given: $42 before tax and shipping. Sliced at 20 g.\n\nThe old one cracked. My budget is $1,200.50 CAD.\nCall (604) 555-0123.\nhttps://example.com/models/60455501234\n\nDelivery: Ship to V5K 0A1, $15.20",
  },
};

test("a viewer's order has no price, contact, address, note or tracking", () => {
  const out = viewerOrder(order);
  const text = JSON.stringify(out);
  for (const hidden of ["$", "41.5", "1,200", "@", "555-0123", "Sampleson", "V5K", "TRACK123", "Sampleville", "hush"]) assert.ok(!text.includes(hidden), hidden);
  assert.equal(out.title, "Stove knob, call (phone) or (email)");
  assert.equal(out.request.name, "Owen");
  assert.equal(out.request.delivery, "Shipping");
  assert.match(out.request.details, /^The old one cracked/);
  assert.match(out.request.details, /models\/60455501234/);
});

test("sticker orders keep the designs, not the payment, address or phone", () => {
  const details = [
    "PAID STICKER ORDER", "Card held, not charged yet", "https://dashboard.stripe.com/payments/pi_1", "", "To print: with the Sticker Printer app running, click", "",
    "1 design, 20 stickers:", "", "1. 20 x 50 x 50 mm round", "   Pink matte", "   open in Sticker Printer: http://127.0.0.1:8420/?import=x", "",
    "Delivery: Letter mail", "Ship to: Mei Sample", "1 Sample St", "Vancouver, BC V5K 0A1", "Phone: 604 555 0123", "", "Customer: Mei Sample <mei@example.com>", "", "Total held: $12.00 CAD",
  ].join("\n");
  assert.equal(viewerDetails(details, "sticker"), "1 design, 20 stickers:\n\n1. 20 x 50 x 50 mm round\n   Pink matte");
});

test("keeps a delivery line the customer wrote, and says where pickups go", () => {
  assert.equal(viewerDetails("Delivery: leave the clips loose\nThanks\n\nDelivery: Pickup in Burnaby", "quote"), "Delivery: leave the clips loose\nThanks");
  assert.equal(viewerOrder({ ...order, request: { ...order.request, delivery: "Pickup in South Surrey" } }).request.delivery, "Pickup in South Surrey");
});

test("an order from before requests were saved still shows", () => {
  assert.equal(viewerOrder({ ...order, request: null }).request, null);
});

test("a viewer's stats have counts, and no money, customers or activity", () => {
  const out = viewerStats({
    days: 30, tz: "America/Vancouver", totals: { visits: 9, orders: 2, revenue: 41.5, added_later: "hush" }, previous: { visits: 4 }, daily: [], heat: {}, pages: [{ page: "/", n: 3 }],
    clicks: [{ label: "Pay $1,041.50 now", n: 1 }], sources: [], countries: [], cities: [], orderPlaces: [], devices: [], events: [],
    customers: [{ email: "owen@example.com", total: 41.5 }], recent: [{ detail: { price: 41.5 } }], added_later: "hush",
  });
  const text = JSON.stringify(out);
  for (const hidden of ["41.5", "1,041", "@", "revenue", "customers", "recent", "hush"]) assert.ok(!text.includes(hidden), hidden);
  assert.equal(out.totals.orders, 2);
  assert.equal(out.clicks[0].label, "Pay $… now");
});
