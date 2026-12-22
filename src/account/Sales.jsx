import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { clsx } from "clsx";
import { salesByWeek } from "../lib/money.js";
import { Card, Columns, Kpi, Legend, Segmented, when } from "./AdminStats.jsx";

// Money paid for prints, on the Stats tab: Stripe payments and Interac
// e-transfers (server: cloudflare/etransfers.js). Each e-transfer is sorted as
// a sale or not; only sales are counted. Always shows everything, whatever
// time range the rest of the tab is on. Cash is in Money.jsx.

const SOURCES = [
  ["stripe", "Stripe", "#2a78d6"],
  ["etransfer", "E-transfers", "#1baf7a"],
];
const dollars = (cents) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const localDate = (at) => new Date(`${at.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
const since = (at) => new Date(`${at.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Vancouver", month: "short", day: "numeric", year: "numeric" });
const count = (items) => `${items.length} payment${items.length === 1 ? "" : "s"}`;
const VIEWS = [
  ["new", "To check"],
  ["sale", "E-transfer sales"],
  ["other", "Not sales"],
  ["stripe", "Stripe"],
];

export function Sales({ refresh }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState("sale");
  const [busy, setBusy] = useState(null);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    try {
      const r = await fetch("/api/account/etransfers");
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Couldn't load sales (${r.status})`);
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

  const sort = async (t, kind) => {
    setBusy(t.id);
    try {
      const r = await fetch("/api/account/etransfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: t.id, kind }),
      });
      if (!r.ok) throw new Error("That didn't save. Try again.");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const list = data?.list || [];
  const sales = list.filter((t) => t.kind === "sale");
  const cards = data?.stripe || [];
  const sum = (items) => items.reduce((s, t) => s + t.cents, 0);
  const unsorted = list.filter((t) => t.kind === "new");
  const shown = view === "stripe" ? cards : list.filter((t) => t.kind === view);
  const allTime = data ? data.allTime.stripe + data.allTime.etransfers : 0;
  const noStripe = Boolean(data?.stripeError);

  const paid = [...cards, ...sales];
  const monthAgo = localDate(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 19));
  const recent = paid.filter((t) => localDate(t.at) > monthAgo);

  const columns = salesByWeek({ payments: paid, entries: [] }).map(({ week }) => {
    const short = new Date(`${week}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short", day: "numeric" });
    return { key: week, short, long: `Week of ${short}`, stripe: 0, etransfer: 0 };
  });
  for (const [source, items] of [["stripe", cards], ["etransfer", sales]]) {
    for (const t of items) columns.findLast((c) => c.key <= localDate(t.at))[source] += t.cents / 100;
  }
  const tip = (r) => {
    const parts = SOURCES.filter(([k]) => r[k]).map(([k, label]) => `${label} ${dollars(Math.round(r[k] * 100))}`);
    return `${r.long}: ${dollars(Math.round((r.stripe + r.etransfer) * 100))}${parts.length ? ` (${parts.join(", ")})` : ""}`;
  };

  return (
    <Card className="mt-4" title="Sales" note="Everything since the first sale, whatever time range is picked above. Stripe is before fees and after refunds. Cash isn't included.">
      {error && <p className="mb-3 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{error}</p>}
      {noStripe && <p className="mb-3 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">Stripe payments are missing from these totals: {data.stripeError}.</p>}
      {!data ? (
        !error && <Loader2 className="animate-spin text-ink/40" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="All sales" value={dollars(allTime)} hint={data.allTime.first ? `since ${since(data.allTime.first)}` : "none yet"} />
            <Kpi label="Last 30 days" value={dollars(sum(recent))} hint={count(recent)} />
            <Kpi label="Stripe" value={noStripe ? "–" : dollars(data.allTime.stripe)} hint={noStripe ? "couldn't be read" : count(cards)} />
            <Kpi label="E-transfers" value={dollars(data.allTime.etransfers)} hint={count(sales)} />
          </div>
          <div className="mt-4">
            <Columns rows={columns} series={SOURCES} label="Sales per week, in dollars" tipFor={tip} height={140} />
            <Legend series={SOURCES} />
          </div>
          {unsorted.length > 0 && (
            <p className="mt-4 text-sm">
              {unsorted.length} e-transfer{unsorted.length === 1 ? "" : "s"} to check, {dollars(sum(unsorted))} not counted yet.
            </p>
          )}
          <div className="mb-2 mt-4 flex flex-wrap items-center justify-between gap-2">
            <Segmented value={view} onChange={setView} options={VIEWS} label="Which payments" />
            {view !== "stripe" && <p className="text-xs text-ink/50">Your choice also applies to that person's next ones.</p>}
          </div>
          {!shown.length ? (
            <p className="py-2 text-sm text-ink/50">{view === "new" ? "Nothing to check." : "None yet."}</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto pr-1 text-sm">
              {shown.map((t) => (
                <li key={t.id} className={clsx("flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-ink/5 py-2", busy === t.id && "opacity-50")}>
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block truncate font-medium">{t.name}</span>
                    <span className="block text-xs text-ink/50">
                      {when(t.at)}
                      {t.message ? ` · “${t.message}”` : ""}
                    </span>
                  </span>
                  <span className="flex-none font-semibold tabular-nums">{dollars(t.cents)}</span>
                  <span className={clsx("flex flex-none gap-1.5", view === "stripe" && "hidden")}>
                    {t.kind !== "sale" && <Sort onClick={() => sort(t, "sale")} disabled={busy}>Sale</Sort>}
                    {t.kind !== "other" && <Sort onClick={() => sort(t, "other")} disabled={busy}>Not a sale</Sort>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function Sort({ children, ...props }) {
  return (
    <button type="button" {...props} disabled={Boolean(props.disabled)} className="rounded-full px-3 py-1 text-xs font-medium ring-1 ring-ink/15 transition hover:ring-ink/40 disabled:opacity-50">
      {children}
    </button>
  );
}
