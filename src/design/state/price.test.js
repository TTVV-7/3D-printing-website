import test from "node:test";
import assert from "node:assert/strict";
import { designPrice, priceText } from "./price.js";
import { partEstimate } from "../../lib/estimateMath.js";
import { estimate as cfg } from "../../../site.config.js";

test("a small part is the order minimum", () => {
  const p = designPrice([{ volume: 8000, area: 2400 }]);
  assert.equal(p.low, cfg.orderMinimum);
  assert.equal(priceText(p), `$${cfg.orderMinimum}`);
});

test("one big part prices as the quote form prices one file", () => {
  const m = { volume: 400000, area: 40000 };
  const p = designPrice([m]);
  const q = partEstimate(m, { material: "PLA", quality: "", quantity: 1 }, cfg);
  assert.equal(p.low, q.low);
  assert.equal(p.high, q.high);
});

test("two parts are one setup, not two; nothing to price is null", () => {
  const a = { volume: 200000, area: 25000 };
  const one = designPrice([a, a]);
  const sep = partEstimate(a, { material: "PLA", quality: "", quantity: 1 }, cfg);
  assert.ok(one.high < 2 * sep.high);
  assert.equal(designPrice([]), null);
  assert.equal(designPrice([{ empty: true }]), null);
});
