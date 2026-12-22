import test from "node:test";
import assert from "node:assert/strict";
import { byMonth } from "./money.js";

const now = new Date("2026-03-10T20:00:00Z");
const cost = (date, kind, cents) => ({ date, kind, cents });

test("adds up each month and keeps a running total, with and without printers", () => {
  const months = byMonth(
    {
      payments: [{ at: "2026-01-20 20:00:00", cents: 5000 }, { at: "2026-03-02 20:00:00", cents: 9000 }],
      entries: [cost("2026-01-05", "printer", 60000), cost("2026-01-06", "supplies", 2000), cost("2026-03-01", "cash", 1000)],
    },
    now,
  );
  assert.deepEqual(months, [
    { month: "2026-01", sales: 5000, supplies: 2000, printer: 60000, profit: 3000, net: -57000, runningProfit: 3000, runningNet: -57000 },
    { month: "2026-02", sales: 0, supplies: 0, printer: 0, profit: 0, net: 0, runningProfit: 3000, runningNet: -57000 },
    { month: "2026-03", sales: 10000, supplies: 0, printer: 0, profit: 10000, net: 10000, runningProfit: 13000, runningNet: -47000 },
  ]);
});

test("puts an evening payment in the Vancouver month", () => {
  const [first] = byMonth({ payments: [{ at: "2026-02-01 05:00:00", cents: 100 }], entries: [] }, now);
  assert.equal(first.month, "2026-01");
});

test("runs across a new year, ignores notes, and copes with nothing", () => {
  assert.deepEqual(byMonth({ payments: [], entries: [cost("2025-11-01", "supplies", 1)] }, now).map((m) => m.month), ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03"]);
  assert.deepEqual(byMonth({ payments: [], entries: [cost("2026-01-01", "missing", 0)] }, now), []);
});
