import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { clsx } from "clsx";
import { Card, Columns, Kpi, Legend, Segmented, niceMax, useTip, useWidth } from "./AdminStats.jsx";

// Money in and out on the Stats tab, by month since the start (server:
// cloudflare/money.js). Printers can be left out, so buying one doesn't hide
// how the printing itself is doing.

const INK = "#0c1a2e";
const SALES = ["sales", "Sales", "#1baf7a"];
const SUPPLIES = ["supplies", "Filament, tents, heaters", "#eb6834"];
const OTHER = ["other", "Rent, wifi, other", "#2a78d6"];
const PRINTERS = ["printer", "Printers", "#4a3aa7"];
const KINDS = [
  ["supplies", "Filament, tent or heater"],
  ["other", "Rent, wifi or other cost"],
  ["printer", "Printer"],
  ["cash", "Cash sale (money in)"],
];
const KIND_NAME = { supplies: "Supplies", other: "Other cost", printer: "Printer", cash: "Cash sale" };

const dollars = (cents) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const whole = (cents) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
const month = (key, opts) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short", ...opts });
const dateName = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });

export function Money({ refresh }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [printers, setPrinters] = useState(true);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    try {
      const r = await fetch("/api/account/money");
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Couldn't load costs (${r.status})`);
      if (id !== latest.current) return;
      setData(body);
      setError(null);
    } catch (e) {
      if (id === latest.current) setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [refresh]);

  // Adds or removes a row. Says whether it worked, so the form can clear.
  const send = async (body) => {
    setBusy(true);
    try {
      const r = await fetch("/api/account/money", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const answer = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(answer.error || "That didn't save. Try again.");
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const months = data?.months || [];
  const ledger = data?.ledger || [];
  const monthly = data?.monthly || [];
  const sum = (k) => months.reduce((s, m) => s + m[k], 0);
  const notes = ledger.filter((e) => e.kind === "missing");
  const entries = ledger.filter((e) => e.kind !== "missing");
  const last = months.at(-1);
  // Missing costs can only make it worse: less ahead, or further behind.
  const standing = (cents) => {
    const word = cents < 0 ? "behind" : "ahead";
    return notes.length > 0 ? `${word}, at ${cents < 0 ? "least" : "most"}` : `${word} so far`;
  };

  return (
    <>
      <Card className="mt-4" title="Money in and out" note="Every month since the start. Sales are Stripe before fees, e-transfers marked as sales, and cash you add. Costs are the ones listed below.">
        {error && <p className="mb-3 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{error}</p>}
        {data?.stripeError && <p className="mb-3 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">Stripe sales are missing here: {data.stripeError}.</p>}
        {notes.map((n) => (
          <p key={n.id} className="mb-3 flex items-start justify-between gap-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            <span>
              <strong className="font-semibold">Costs are incomplete.</strong> {n.what}
            </span>
            <button type="button" disabled={busy} onClick={() => send({ remove: n.id })} className="flex-none text-xs font-medium underline disabled:opacity-50">
              They're all in now
            </button>
          </p>
        ))}
        {!data ? (
          !error && <Loader2 className="animate-spin text-ink/40" />
        ) : (
          <>
            {last && (
              <>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Kpi label="Money in" value={whole(sum("sales"))} hint="all sales" />
                  <Kpi label="Money out" value={whole(sum("supplies") + sum("other") + sum("printer"))} hint={`${whole(sum("printer"))} of it printers`} />
                  <Kpi label="Without printers" value={whole(last.runningProfit)} hint={standing(last.runningProfit)} />
                  <Kpi label="With printers" value={whole(last.runningNet)} hint={standing(last.runningNet)} />
                </div>
                <div className="mb-3 mt-4">
                  <Segmented
                    value={printers ? "yes" : "no"}
                    onChange={(v) => setPrinters(v === "yes")}
                    options={[
                      ["yes", "With printers"],
                      ["no", "Without printers"],
                    ]}
                    label="Count printers"
                  />
                </div>
                <Chart months={months} printers={printers} />
                <Months months={months} />
              </>
            )}
            <AddRow busy={busy} onAdd={send} />
            {monthly.length > 0 && <Monthly items={monthly} busy={busy} onSend={send} />}
            {entries.length > 0 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium">Costs and cash sales ({entries.length})</summary>
                <ul className="mt-2 max-h-96 overflow-y-auto pr-1 text-sm">
                  {entries.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 border-b border-ink/5 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.what}</span>
                        <span className="block text-xs text-ink/50">
                          {dateName(e.date)} · {KIND_NAME[e.kind]}
                        </span>
                      </span>
                      <span className="flex-none font-semibold tabular-nums">
                        {e.kind === "cash" ? "+" : "−"}
                        {dollars(e.cents)}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove ${e.what}`}
                        onClick={() => window.confirm(`Remove "${e.what}", ${dollars(e.cents)}?`) && send({ remove: e.id })}
                        className="flex-none rounded-full p-1.5 text-ink/40 hover:text-ink disabled:opacity-50"
                      >
                        <X size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </Card>
      {data?.weeks?.length > 0 && <Weeks weeks={data.weeks} />}
    </>
  );
}

// Sales per week, Monday to Sunday.
function Weeks({ weeks }) {
  const day = (w) => new Date(`${w}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short", day: "numeric" });
  const rows = weeks.slice(-26).map((w) => ({ key: w.week, short: day(w.week), sales: w.cents / 100, cents: w.cents }));
  // The average leaves this week out, since it isn't over.
  const full = weeks.slice(-9, -1);
  const best = weeks.reduce((a, b) => (b.cents > a.cents ? b : a));
  return (
    <Card className="mt-4" title="Money made per week" note="Sales from Stripe, e-transfers and cash, Monday to Sunday, before costs.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="This week" value={whole(weeks.at(-1).cents)} hint="so far" />
        <Kpi label="Last week" value={whole(weeks.at(-2)?.cents || 0)} />
        <Kpi label="Average week" value={whole(full.length ? full.reduce((s, w) => s + w.cents, 0) / full.length : 0)} hint={full.length ? `last ${full.length} full week${full.length === 1 ? "" : "s"}` : "no full weeks yet"} />
        <Kpi label="Best week" value={whole(best.cents)} hint={`week of ${day(best.week)}`} />
      </div>
      <div className="mt-4">
        <Columns rows={rows} series={[SALES]} label="Sales per week, in dollars" tipFor={(r) => `Week of ${r.short}: ${dollars(r.cents)}`} height={160} />
      </div>
    </Card>
  );
}

// Sales above the line, costs below it, and the running total over both.
function Chart({ months, printers }) {
  const t = useTip();
  const costs = printers ? [SUPPLIES, OTHER, PRINTERS] : [SUPPLIES, OTHER];
  const running = printers ? "runningNet" : "runningProfit";
  const net = printers ? "net" : "profit";
  const W = useWidth(t.box);
  const H = 240;
  const pad = { l: 52, r: 58, t: 12, b: 24 };
  const out = (m) => costs.reduce((s, [k]) => s + m[k], 0);
  const up = Math.max(...months.map((m) => Math.max(m.sales, m[running])), 0) / 100;
  const down = Math.max(...months.map((m) => Math.max(out(m), -m[running])), 0) / 100;
  // One step size both ways, so the gridlines are even.
  const step = niceMax(Math.max(up, down, 4)) / 2;
  const top = Math.ceil(up / step) * step;
  const bottom = -Math.ceil(down / step) * step;
  const y = (v) => pad.t + ((top - v) / (top - bottom || 1)) * (H - pad.t - pad.b);
  const ticks = [];
  for (let v = bottom; v <= top; v += step) ticks.push(v);
  const slot = (W - pad.l - pad.r) / months.length;
  const bw = Math.min(24, slot * 0.6);
  const mid = (i) => pad.l + (i + 0.5) * slot;
  const every = Math.ceil(30 / slot);
  const end = months.at(-1)[running];
  const tip = (m) => (
    <span className="grid grid-cols-[auto_auto] gap-x-3">
      <strong className="col-span-2">{month(m.month, { year: "numeric" })}</strong>
      {[SALES, ...costs].map(([k, label]) => (
        <span key={k} className="contents">
          <span>{label}</span>
          <span className="text-right tabular-nums">{dollars(k === "sales" ? m[k] : -m[k] || 0)}</span>
        </span>
      ))}
      <span>This month</span>
      <span className="text-right font-semibold tabular-nums">{dollars(m[net])}</span>
      <span>Running total</span>
      <span className="text-right font-semibold tabular-nums">{dollars(m[running])}</span>
    </span>
  );

  return (
    <>
      <div ref={t.box} className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="Sales, costs and running total by month, in dollars" onMouseLeave={t.hide}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={INK} strokeOpacity={v === 0 ? 0.35 : 0.08} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill={INK} fillOpacity="0.5">
                {whole(v * 100)}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            let base = 0;
            const parts = costs.filter(([k]) => m[k] > 0);
            return (
              <g key={m.month}>
                {m.sales > 0 && <path d={bar(mid(i) - bw / 2, y(0), bw, y(m.sales / 100))} fill={SALES[2]} />}
                {parts.map(([k, , colour], j) => {
                  const from = y(-base / 100) + (j ? 2 : 0);
                  base += m[k];
                  return <path key={k} d={bar(mid(i) - bw / 2, from, bw, Math.max(from + 1, y(-base / 100)), j < parts.length - 1)} fill={colour} />;
                })}
                {i % every === 0 && (
                  <text x={mid(i)} y={H - 6} textAnchor="middle" fontSize="11" fill={INK} fillOpacity="0.5">
                    {month(m.month)}
                  </text>
                )}
              </g>
            );
          })}
          <polyline points={months.map((m, i) => `${mid(i)},${y(m[running] / 100)}`).join(" ")} fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <polyline points={months.map((m, i) => `${mid(i)},${y(m[running] / 100)}`).join(" ")} fill="none" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <circle cx={mid(months.length - 1)} cy={y(end / 100)} r="4" fill={INK} stroke="#fff" strokeWidth="2" />
          <text x={mid(months.length - 1) + bw / 2 + 6} y={y(end / 100) + 4} fontSize="12" fontWeight="600" fill={INK}>
            {whole(end)}
          </text>
          {months.map((m, i) => (
            <rect key={m.month} x={mid(i) - slot / 2} y={pad.t} width={slot} height={H - pad.t - pad.b} fill="transparent" onMouseMove={t.show(tip(m))} />
          ))}
        </svg>
        {t.el}
      </div>
      <Legend series={[SALES, ...costs, ["running", "Running total", INK]]} />
    </>
  );
}

// A bar from the zero line to `to`, up or down, rounded at its far end.
function bar(x, from, w, to, square) {
  const r = square ? 0 : Math.min(4, w / 2, Math.abs(to - from));
  const back = to < from ? r : -r;
  return `M${x},${from}V${to + back}Q${x},${to} ${x + r},${to}H${x + w - r}Q${x + w},${to} ${x + w},${to + back}V${from}z`;
}

function Months({ months }) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium">Month by month</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
          <thead className="text-xs text-ink/50">
            <tr>
              {["Month", "Sales", "Supplies", "Rent, other", "Printers", "Without printers", "With printers"].map((h, i) => (
                <th key={h} className={clsx("py-1 pl-4 font-medium", !i && "pl-0 text-left")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr key={m.month} className="border-t border-ink/5">
                <td className="py-1.5 text-left">{month(m.month, { year: "numeric" })}</td>
                {[m.sales, m.supplies, m.other, m.printer, m.profit, m.net].map((v, i) => (
                  <td key={i} className="py-1.5 pl-4">
                    {dollars(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// Costs that add themselves every month, until they're stopped.
function Monthly({ items, busy, onSend }) {
  const [edit, setEdit] = useState(null); // { id, amount }
  const save = async (e) => {
    e.preventDefault();
    if (await onSend({ monthly: edit.id, cents: Math.round(Number(edit.amount) * 100) })) setEdit(null);
  };
  const due = (m) => {
    const [y, mo] = m.next.split("-").map(Number);
    return dateName(`${m.next}-${String(Math.min(m.day, new Date(Date.UTC(y, mo, 0)).getUTCDate())).padStart(2, "0")}`);
  };
  const link = "flex-none text-xs font-medium underline disabled:opacity-50";
  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium">Every month ({dollars(items.reduce((s, m) => s + m.cents, 0))})</h3>
      <ul className="mt-1 text-sm">
        {items.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/5 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{m.what}</span>
              <span className="block text-xs text-ink/50">Next on {due(m)}</span>
            </span>
            {edit?.id === m.id ? (
              <form onSubmit={save} className="flex items-center gap-3">
                <input autoFocus aria-label={`New monthly amount for ${m.what}`} type="number" min="0.01" step="0.01" inputMode="decimal" required value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} className="field h-9 w-24 py-1" />
                <button type="submit" disabled={busy} className={link}>
                  Save
                </button>
                <button type="button" onClick={() => setEdit(null)} className={link}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span className="flex-none font-semibold tabular-nums">−{dollars(m.cents)}</span>
                <button type="button" disabled={busy} aria-label={`Change ${m.what}`} onClick={() => setEdit({ id: m.id, amount: (m.cents / 100).toFixed(2) })} className={link}>
                  Change
                </button>
                <button type="button" disabled={busy} aria-label={`Stop ${m.what}`} onClick={() => window.confirm(`Stop adding "${m.what}" every month? Months already added stay.`) && onSend({ stop: m.id })} className={link}>
                  Stop
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddRow({ busy, onAdd }) {
  const [row, setRow] = useState({ kind: "supplies", date: today(), what: "", amount: "", monthly: false });
  const set = (k) => (e) => setRow({ ...row, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const cents = Math.round(Number(row.amount) * 100);
    if (await onAdd({ kind: row.kind, date: row.date, what: row.what, cents, monthly: repeats && row.monthly })) setRow({ ...row, what: "", amount: "", monthly: false });
  };
  const repeats = row.kind !== "cash";
  const field = "field h-10 py-1";
  return (
    <form onSubmit={submit} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[1.3fr_1fr_1.6fr_0.8fr_auto]">
      <select aria-label="Kind" value={row.kind} onChange={set("kind")} className={clsx(field, "col-span-2 sm:col-span-1")}>
        {KINDS.map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
      <input aria-label="Date" type="date" required value={row.date} onChange={set("date")} className={field} />
      <input aria-label="Amount in dollars, tax included" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="$ with tax" value={row.amount} onChange={set("amount")} className={clsx(field, "sm:order-1")} />
      <input aria-label="What it was" required maxLength={200} placeholder="What was it?" value={row.what} onChange={set("what")} className={clsx(field, "col-span-2 sm:col-span-1")} />
      {repeats && (
        <label className="col-span-2 flex items-center gap-2 text-sm sm:order-3 sm:col-span-full">
          <input type="checkbox" checked={row.monthly} onChange={(e) => setRow({ ...row, monthly: e.target.checked })} className="h-4 w-4 accent-ink" />
          Add this every month, starting on that date
        </label>
      )}
      <button type="submit" disabled={busy} className="col-span-2 h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-50 sm:order-2 sm:col-span-1">
        Add
      </button>
    </form>
  );
}
