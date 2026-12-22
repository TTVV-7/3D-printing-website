import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { clsx } from "clsx";
import { Card, Columns, Kpi, Segmented, when } from "./AdminStats.jsx";

// Interac e-transfers on the Stats tab (server: cloudflare/etransfers.js).
// Each one is sorted as a sale or not; only sales are counted.

const GREEN = "#1baf7a";
const dollars = (cents) => (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
const localDate = (at) => new Date(`${at.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
const VIEWS = [
  ["new", "To check"],
  ["sale", "Sales"],
  ["other", "Not sales"],
];

// `rows` are the chart's columns (a day or a week each), from AdminStats.
export function ETransfers({ days, rows }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState("new");
  const [busy, setBusy] = useState(null);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    try {
      const r = await fetch(`/api/account/etransfers?days=${days}`);
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Couldn't load e-transfers (${r.status})`);
      if (id !== latest.current) return;
      setData(body);
      setError(null);
    } catch (e) {
      if (id === latest.current) setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [days, rows]);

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
  const start = rows[0]?.key || "";
  const sales = list.filter((t) => t.kind === "sale" && localDate(t.at) >= start);
  const total = sales.reduce((s, t) => s + t.cents, 0);
  const unsorted = list.filter((t) => t.kind === "new");
  const shown = list.filter((t) => t.kind === view);

  const columns = rows.map((r) => ({ key: r.key, short: r.short, long: r.long, sales: 0, count: 0 }));
  for (const t of sales) {
    const col = columns.findLast((c) => c.key <= localDate(t.at));
    col.sales += t.cents / 100;
    col.count += 1;
  }

  return (
    <Card className="mt-4" title="E-transfers" note="Interac transfers paid into your account. Only the ones you mark as sales are counted.">
      {error && <p className="mb-3 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{error}</p>}
      {!data ? (
        !error && <Loader2 className="animate-spin text-ink/40" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Kpi label="E-transfer sales" value={dollars(total)} hint={`${sales.length} in this period`} />
            <Kpi label="Last 12 months" value={dollars(data.yearCents)} hint="e-transfer sales only" />
            <Kpi label="To check" value={unsorted.length} hint={unsorted.length ? `${dollars(unsorted.reduce((s, t) => s + t.cents, 0))} not counted yet` : "all sorted"} />
          </div>
          <div className="mt-4">
            <Columns
              rows={columns}
              series={[["sales", "Sales", GREEN]]}
              label="E-transfer sales over time, in dollars"
              tipFor={(r) => `${r.long}: ${dollars(Math.round(r.sales * 100))}${r.count ? ` from ${r.count}` : ""}`}
              height={140}
            />
          </div>
          <div className="mb-2 mt-4 flex flex-wrap items-center justify-between gap-2">
            <Segmented value={view} onChange={setView} options={VIEWS} label="Which e-transfers" />
            <p className="text-xs text-ink/50">Your choice also applies to that person's next ones.</p>
          </div>
          {!shown.length ? (
            <p className="py-2 text-sm text-ink/50">{view === "new" ? "Nothing to check." : "None in this period."}</p>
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
                  <span className="flex flex-none gap-1.5">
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
