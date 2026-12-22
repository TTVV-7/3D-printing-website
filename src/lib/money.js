// Money in and out by month, for the graph on the admin Stats tab.
// `payments` are sales, `entries` the ledger's rows (cloudflare/money.js):
// supplies and printers are costs, cash is a sale paid in cash.
const localMonth = (at) => new Date(`${at.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" }).slice(0, 7);

function monthsBetween(first, last) {
  const out = [];
  let [y, m] = first.split("-").map(Number);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > last) return out;
    out.push(key);
    if (++m > 12) [y, m] = [y + 1, 1];
  }
}

// All amounts are cents. `profit` leaves printers out, `net` counts them, and
// `runningProfit` / `runningNet` are those added up since the first month.
export function byMonth({ payments, entries }, now = new Date()) {
  const rows = [
    ...payments.map((p) => [localMonth(p.at), "sales", p.cents]),
    ...entries.filter((e) => ["supplies", "printer", "cash"].includes(e.kind)).map((e) => [e.date.slice(0, 7), e.kind === "cash" ? "sales" : e.kind, e.cents]),
  ];
  if (!rows.length) return [];
  const keys = rows.map(([month]) => month).sort();
  const today = localMonth(now.toISOString().slice(0, 19));
  const months = new Map(monthsBetween(keys[0], keys.at(-1) > today ? keys.at(-1) : today).map((month) => [month, { month, sales: 0, supplies: 0, printer: 0 }]));
  for (const [month, key, cents] of rows) months.get(month)[key] += cents;
  let runningProfit = 0;
  let runningNet = 0;
  return [...months.values()].map((m) => {
    const profit = m.sales - m.supplies;
    const net = profit - m.printer;
    return { ...m, profit, net, runningProfit: (runningProfit += profit), runningNet: (runningNet += net) };
  });
}

const DAY = 86400000;
const localDay = (at) => new Date(`${at.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
const monday = (date) => {
  const d = new Date(`${date}T00:00:00Z`);
  return new Date(d - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
};

// Sales per week, Monday to Sunday, from the first sale to this week. In cents.
export function salesByWeek({ payments, entries }, now = new Date()) {
  const rows = [
    ...payments.map((p) => [monday(localDay(p.at)), p.cents]),
    ...entries.filter((e) => e.kind === "cash").map((e) => [monday(e.date), e.cents]),
  ];
  if (!rows.length) return [];
  const days = rows.map(([week]) => week).sort();
  const thisWeek = monday(localDay(now.toISOString().slice(0, 19)));
  const last = days.at(-1) > thisWeek ? days.at(-1) : thisWeek;
  const weeks = new Map();
  for (let t = Date.parse(days[0]); t <= Date.parse(last); t += 7 * DAY) weeks.set(new Date(t).toISOString().slice(0, 10), 0);
  for (const [week, cents] of rows) weeks.set(week, weeks.get(week) + cents);
  return [...weeks].map(([week, cents]) => ({ week, cents }));
}
