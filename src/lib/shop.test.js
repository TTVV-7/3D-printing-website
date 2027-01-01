import test from "node:test";
import assert from "node:assert/strict";
import { filamentKey, printerSteps, stock } from "./shop.js";

const spool = (colour, spools, grams = 1000) => ({ brand: "Acme", material: "PLA", variety: "Matte", colour, grams, spools });

test("adds the same filament up across orders and leaves uncounted ones open", () => {
  const rows = stock([spool("Black", 2), spool("black", 1), spool("White", 1, 500)], []);
  assert.deepEqual(rows.map((r) => [r.colour, r.spools, r.bought, r.used, r.left]), [["Black", 3, 3000, null, null], ["White", 1, 500, null, null]]);
});

test("a count sets what's used, and later spools add to what's left", () => {
  const counts = [{ key: filamentKey(spool("Black")), grams: 1500, counted: "2026-01-02" }];
  assert.deepEqual(stock([spool("Black", 2)], counts).map((r) => [r.used, r.left]), [[1500, 500]]);
  assert.deepEqual(stock([spool("Black", 3)], counts).map((r) => [r.used, r.left]), [[1500, 1500]]);
  assert.deepEqual(stock([spool("Black", 1)], counts).map((r) => [r.used, r.left]), [[1000, 0]]);
});

test("counts printers from the day they arrive", () => {
  const p = (arrived) => ({ arrived });
  assert.deepEqual(printerSteps([p("2026-02-01"), p("2026-01-01"), p("2026-02-01"), p(null), p("2026-12-01")], "2026-03-01"), [
    { date: "2026-01-01", count: 1 },
    { date: "2026-02-01", count: 3 },
  ]);
});
