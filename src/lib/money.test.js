import test from "node:test";
import assert from "node:assert/strict";
import { byMonth, monthlyDue, salesByWeek } from "./money.js";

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
    { month: "2026-01", sales: 5000, supplies: 2000, other: 0, printer: 60000, profit: 3000, net: -57000, runningProfit: 3000, runningNet: -57000 },
    { month: "2026-02", sales: 0, supplies: 0, other: 0, printer: 0, profit: 0, net: 0, runningProfit: 3000, runningNet: -57000 },
    { month: "2026-03", sales: 10000, supplies: 0, other: 0, printer: 0, profit: 10000, net: 10000, runningProfit: 13000, runningNet: -47000 },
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

test("counts rent and other costs, with and without printers", () => {
  const [m] = byMonth({ payments: [], entries: [cost("2026-03-01", "other", 47500), cost("2026-03-01", "cash", 50000)] }, now);
  assert.equal(m.other, 47500);
  assert.equal(m.profit, 2500);
  assert.equal(m.net, 2500);
});

test("adds a monthly cost once it's due, catching up over a new year", () => {
  const rent = { id: "rent", kind: "other", what: "Garage", cents: 47500, day: 1, next: "2026-12" };
  assert.deepEqual(monthlyDue([rent], "2026-11-30"), { rows: [], moved: [] });
  const { rows, moved } = monthlyDue([rent], "2027-01-01");
  assert.deepEqual(rows.map((r) => [r.id, r.date, r.cents]), [["rent-2026-12", "2026-12-01", 47500], ["rent-2027-01", "2027-01-01", 47500]]);
  assert.deepEqual(moved, [{ id: "rent", from: "2026-12", next: "2027-02" }]);
});

test("a monthly cost on the 31st falls on a short month's last day", () => {
  const item = { id: "a", kind: "other", what: "x", cents: 1, day: 31, next: "2027-01" };
  assert.deepEqual(monthlyDue([item], "2027-02-28").rows.map((r) => r.date), ["2027-01-31", "2027-02-28"]);
});
