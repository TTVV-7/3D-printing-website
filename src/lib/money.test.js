import test from "node:test";
import assert from "node:assert/strict";
import { byMonth, salesByWeek } from "./money.js";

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

test("adds sales up by Vancouver week, Monday to Sunday, with empty weeks", () => {
  const weeks = salesByWeek(
    {
      // Sunday evening in Vancouver, already Monday in UTC.
      payments: [{ at: "2026-02-23 05:00:00", cents: 100 }, { at: "2026-02-23 20:00:00", cents: 200 }],
      entries: [cost("2026-03-01", "cash", 50), cost("2026-01-01", "supplies", 999)],
    },
    now,
  );
  assert.deepEqual(weeks, [
    { week: "2026-02-16", cents: 100 },
    { week: "2026-02-23", cents: 250 },
    { week: "2026-03-02", cents: 0 },
    { week: "2026-03-09", cents: 0 },
  ]);
  assert.deepEqual(salesByWeek({ payments: [], entries: [] }, now), []);
});
