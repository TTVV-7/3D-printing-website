import test from "node:test";
import assert from "node:assert/strict";
import { addUp, billable, leavesBC, lineName, readLink, shippingShown, startingPrice, toCents } from "./payLink.js";

const order = (over) => ({ id: "a", kind: "quote", status: "received", total: 42, title: "A hook", request: { details: "" }, ...over });
const body = (over) => ({ lines: [{ id: "a", name: "Hook", cents: 4200 }], shipping: 0, pst: true, ...over });

test("reads typed amounts, and nothing that isn't one", () => {
  assert.deepEqual(["12", "12.5", "$1,200.50", " 8 ", "0"].map(toCents), [1200, 1250, 120050, 800, 0]);
  assert.deepEqual(["", "abc", "-5", "1.234", "1e3", null].map(toCents), [null, null, null, null, null, null]);
});

test("PST goes on the whole of it, shipping included, rounded once", () => {
  assert.deepEqual(addUp([{ cents: 4200 }, { cents: 1000 }], 1500, true), { subtotal: 6700, pst: 469, total: 7169 });
  assert.deepEqual(addUp([{ cents: 107 }, { cents: 107 }, { cents: 107 }], 0, true), { subtotal: 321, pst: 22, total: 343 });
  assert.deepEqual(addUp([{ cents: 4200 }], 0, false), { subtotal: 4200, pst: 0, total: 4200 });
});

test("only a parcel leaving BC starts without PST", () => {
  assert.equal(leavesBC("Ship to M5V 2T6"), true);
  assert.equal(leavesBC("Ship to m5v2t6"), true);
  for (const d of ["Ship to V5K 0A1", "Ship to V1Y 1A1", "Pickup in Burnaby", "Ship to (no postal code)", "Ship to M5", null]) assert.equal(leavesBC(d), false, d);
});

test("starts from the price on the request, and says how sure it is", () => {
  assert.deepEqual(startingPrice(order({ request: { details: "Firm price given: $42 before tax" } })), { cents: 4200, sure: "firm" });
  assert.deepEqual(startingPrice(order()), { cents: 4200, sure: "estimate" });
  assert.deepEqual(startingPrice(order({ kind: "email", request: null })), { cents: 4200, sure: "set" });
  for (const total of [null, 0]) assert.deepEqual(startingPrice(order({ total })), { cents: null, sure: "none" });
});

test("finds the flat shipping the form showed", () => {
  const at = (line) => shippingShown(order({ request: { details: `A hook\n\n${line}` } }));
  assert.equal(at("Delivery: Ship to M5V 2T6: $15 flat, tracked. About 300 g."), 1500);
  assert.equal(at("Delivery: Ship to M5V 2T6: $8 for small light orders like magnets, $15 for other small parcels, still to confirm."), 0);
  assert.equal(at("Delivery: Pickup in Vancouver"), 0);
});

test("line names drop the pickup tag and stay short", () => {
  assert.equal(lineName(order({ title: "[Burnaby pickup] A\n hook" })), "A hook");
  assert.equal(lineName(order({ title: "" })), "3D printing");
  assert.equal(lineName(order({ title: "x".repeat(200) })).length, 80);
});

test("sticker, cancelled and paid orders can't be billed", () => {
  assert.equal(billable(order()), true);
  assert.equal(billable(order({ status: "printing" })), true);
  for (const o of [{ kind: "sticker" }, { status: "cancelled" }, { status: "paid" }]) assert.equal(billable(order(o)), false);
  assert.equal(billable(order({ status: "printing" }), [{ status: "paid", orders: ["a"] }]), false);
  assert.equal(billable(order(), [{ status: "open", orders: ["a"] }]), true);
});

test("checks what the page sends", () => {
  assert.equal(readLink(body({ shipping: 1500 })).total, 6099);
  const line = (over) => ({ id: "a", name: "Hook", cents: 4200, ...over });
  for (const bad of [
    null, {}, { lines: [] }, { lines: [line({ cents: 0 })] }, { lines: [line({ cents: 12.5 })] }, { lines: [line({ cents: "42" })] }, { lines: [line({ cents: 1e9 })] },
    { lines: [line({ name: " " })] }, { lines: [line(), line()] }, { shipping: -1 }, { pst: "yes" }, { lines: [line({ cents: 10 })] },
    { lines: Array.from({ length: 16 }, (_, i) => line({ id: `o${i}` })) },
  ]) assert.ok(readLink(bad && Object.keys(bad).length ? body(bad) : bad).error, JSON.stringify(bad));
});
