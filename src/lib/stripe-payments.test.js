import test from "node:test";
import assert from "node:assert/strict";
import { readCharges } from "./stripe-payments.js";

const charge = (over) => ({
  id: "ch_3ABCacct1230xyz",
  status: "succeeded",
  livemode: true,
  currency: "cad",
  amount: 5000,
  amount_captured: 5000,
  amount_refunded: 0,
  created: 1790000000,
  billing_details: { name: "Pat Sample" },
  ...over,
});
const cents = (over) => readCharges([charge(over)], "acct123").map((p) => p.cents);

test("counts a payment before fees", () => {
  assert.deepEqual(readCharges([charge()], "acct123"), [{ id: "ch_3ABCacct1230xyz", at: "2026-09-21 14:13:20", name: "Pat Sample", cents: 5000 }]);
});

test("takes refunds off, and drops a payment refunded in full", () => {
  assert.deepEqual(cents({ amount_refunded: 2000 }), [3000]);
  assert.deepEqual(cents({ amount_refunded: 5000 }), []);
});

test("skips failed and test payments, and another account's", () => {
  assert.deepEqual(cents({ status: "failed" }), []);
  assert.deepEqual(cents({ livemode: false }), []);
  assert.deepEqual(cents({ id: "ch_3ABCother990xyz" }), []);
});

test("uses the Canadian amount for a payment in another currency", () => {
  assert.deepEqual(cents({ currency: "usd", balance_transaction: { currency: "cad", amount: 7000 } }), [7000]);
  assert.deepEqual(cents({ currency: "usd", amount_refunded: 2500, balance_transaction: { currency: "cad", amount: 7000 } }), [3500]);
  assert.deepEqual(cents({ currency: "usd" }), []);
});
