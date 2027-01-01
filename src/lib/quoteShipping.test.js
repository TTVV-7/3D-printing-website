import { test } from "node:test";
import assert from "node:assert/strict";
import { quoteShipping as cfg } from "../../site.config.js";
import { billedGrams, daysTo, shippingPrice, zoneOf } from "./quoteShipping.js";

const part = (mm, qty = 1) => [{ size: [mm, mm, mm], qty }];

test("small light orders cost less than other small parcels", () => {
  assert.deepEqual(shippingPrice(part(60), 50), { kind: "flat", price: 8 });
  assert.deepEqual(shippingPrice([{ size: [130, 130, 50], qty: 1 }], 200), { kind: "flat", price: 8 }); // a coaster set
  assert.deepEqual(shippingPrice(part(100), 400), { kind: "flat", price: 15 });
});

test("a heavy or bulky one is quoted", () => {
  assert.equal(shippingPrice(part(60), 900).kind, "quote"); // over 1 kg with its box
  assert.equal(shippingPrice(part(200), 50).kind, "quote"); // light, but bulky
  assert.equal(shippingPrice(part(60, 100), 500).kind, "quote"); // many copies
});

test("bulky parcels are billed by size", () => {
  assert.equal(Math.round(billedGrams(part(100), 20)), 288); // 12 cm cube
  assert.equal(billedGrams(part(20), 300), 480); // its weight, with the box
});

test("days in the mail follow the postal code", () => {
  assert.deepEqual(daysTo(zoneOf("M5V 1A1")), cfg.days.central);
  assert.equal(daysTo(zoneOf("")), null);
});
