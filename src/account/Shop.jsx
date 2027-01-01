import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { clsx } from "clsx";
import { Card, Kpi, useTip, useWidth } from "./AdminStats.jsx";
import { printerSteps } from "../lib/shop.js";

// Printers over time and filament in stock, on the Stats tab (server:
// cloudflare/shop.js). Nothing records what each print uses, so filament used
// is worked out from a count of what's left.

const INK = "#0c1a2e";
const PURPLE = "#4a3aa7";
const field = "field h-10 py-1";
const dateName = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const kg = (g) => `${(g / 1000).toLocaleString("en-CA", { maximumFractionDigits: 1 })} kg`;
const spools = (n) => `${n.toLocaleString("en-CA", { maximumFractionDigits: 2 })} spool${n === 1 ? "" : "s"}`;
const filamentName = (f) => [f.brand, f.material, f.variety].filter(Boolean).join(" ");

export function Shop({ refresh }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const load = async () => {
    const id = ++latest.current;
    try {
      const r = await fetch("/api/account/shop");
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || `Couldn't load printers and filament (${r.status})`);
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

  // Saves one change. Says whether it worked, so a form can clear.
  const send = async (body) => {
    setBusy(true);
    try {
      const r = await fetch("/api/account/shop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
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

  return (
    <>
      {error && <p className="mt-4 rounded-xl bg-flame-100 px-3 py-2 text-sm text-flame-600">{error}</p>}
      {!data ? (
        !error && <Loader2 className="mt-4 animate-spin text-ink/40" />
      ) : (
        <>
          <Printers data={data} busy={busy} send={send} />
          <Filament data={data} busy={busy} send={send} />
        </>
      )}
    </>
  );
}

function Printers({ data, busy, send }) {
  const { printers, today } = data;
  const [name, setName] = useState("");
  const steps = printerSteps(printers, today);
  const coming = printers.filter((p) => !p.arrived || p.arrived > today).length;
  const add = async (e) => {
    e.preventDefault();
    if (await send({ savePrinter: { name, ordered: today } })) setName("");
  };
  return (
    <Card className="mt-4" title="Printers" note="How many you had over time, counted from the day each one arrived.">
      <p className="text-sm">
        <strong className="text-2xl font-semibold tabular-nums">{steps.at(-1)?.count || 0}</strong> now{coming > 0 && `, ${coming} on the way`}
      </p>
      {steps.length > 0 && <PrinterChart steps={steps} today={today} />}
      <ul className="mt-3 text-sm">
        {printers.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-ink/5 py-2">
            <span className="min-w-0 flex-1 basis-40">
              <span className="block truncate font-medium">{p.name}</span>
              <span className="block text-xs text-ink/50">{p.ordered ? `Ordered ${dateName(p.ordered)}` : ""}</span>
            </span>
            {!p.arrived && (
              <button type="button" disabled={busy} onClick={() => send({ savePrinter: { ...p, arrived: today } })} className="rounded-full px-3 py-1 text-xs font-medium ring-1 ring-ink/15 hover:ring-ink/40 disabled:opacity-50">
                It's here
              </button>
            )}
            <label className="flex items-center gap-2 text-xs text-ink/50">
              Arrived
              <DateBox key={p.arrived} value={p.arrived} label={`Date ${p.name} arrived`} onSave={(arrived) => send({ savePrinter: { ...p, arrived } })} />
            </label>
            <Remove busy={busy} what={p.name} onRemove={() => send({ removePrinter: p.id })} />
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input aria-label="New printer" required maxLength={80} placeholder="Add a printer" value={name} onChange={(e) => setName(e.target.value)} className={clsx(field, "min-w-0 flex-1")} />
        <AddButton busy={busy} />
      </form>
    </Card>
  );
}

// Saves when you leave the box, so a half-typed year isn't sent.
function DateBox({ value, label, onSave }) {
  const [date, setDate] = useState(value || "");
  return <input type="date" aria-label={label} value={date} onChange={(e) => setDate(e.target.value)} onBlur={() => date !== (value || "") && onSave(date || null)} className="field h-9 w-36 py-1 text-sm text-ink" />;
}

function PrinterChart({ steps, today }) {
  const t = useTip();
  const W = useWidth(t.box);
  const H = 130;
  const pad = { l: 22, r: 10, t: 10, b: 22 };
  const max = steps.at(-1).count;
  const from = Date.parse(`${steps[0].date.slice(0, 7)}-01`);
  const to = Math.max(Date.parse(today), from + 86400000);
  const x = (d) => pad.l + ((Date.parse(d) - from) / (to - from)) * (W - pad.l - pad.r);
  const y = (n) => pad.t + (1 - n / max) * (H - pad.t - pad.b);
  let path = `M${x(steps[0].date)},${y(0)}`;
  for (const s of steps) path += `H${x(s.date)}V${y(s.count)}`;
  path += `H${x(today)}`;
  const months = [];
  for (let d = new Date(from); d <= to; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 10));
  const every = Math.ceil(months.length / ((W - pad.l) / 40));
  const every2 = Math.ceil(max / 4);
  const ticks = Array.from({ length: max + 1 }, (_, n) => n).filter((n) => n % every2 === 0);
  return (
    <div ref={t.box} className="relative mt-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="Number of printers over time" onMouseLeave={t.hide}>
        {ticks.map((n) => (
          <g key={n}>
            <line x1={pad.l} x2={W - pad.r} y1={y(n)} y2={y(n)} stroke={INK} strokeOpacity={n ? 0.08 : 0.35} />
            <text x={pad.l - 8} y={y(n) + 4} textAnchor="end" fontSize="11" fill={INK} fillOpacity="0.5">
              {n}
            </text>
          </g>
        ))}
        {months.map((d, i) =>
          i % every || x(d) > W - 24 ? null : (
            <text key={d} x={x(d)} y={H - 5} fontSize="11" fill={INK} fillOpacity="0.5">
              {new Date(d).toLocaleDateString("en-CA", { timeZone: "UTC", month: "short" })}
            </text>
          ),
        )}
        <path d={`${path}V${y(0)}z`} fill={PURPLE} fillOpacity="0.12" />
        <path d={path} fill="none" stroke={PURPLE} strokeWidth="2" strokeLinejoin="round" />
        {steps.map((s, i) => {
          const end = steps[i + 1]?.date || today;
          return <rect key={s.date} x={x(s.date)} y={pad.t} width={Math.max(4, x(end) - x(s.date))} height={H - pad.t - pad.b} fill="transparent" onMouseMove={t.show(`${s.count} printer${s.count === 1 ? "" : "s"} from ${dateName(s.date)}`)} />;
        })}
      </svg>
      {t.el}
    </div>
  );
}

function Filament({ data, busy, send }) {
  const { stock, bought } = data;
  const sum = (k) => stock.reduce((s, f) => s + (f[k] || 0), 0);
  const open = stock.filter((f) => f.left == null);
  const counted = stock.length > open.length;
  const hint = !counted ? "count your spools to see this" : open.length ? `${open.length} kind${open.length === 1 ? "" : "s"} not counted yet` : "all counted";
  return (
    <Card className="mt-4" title="Filament" note="In spools. Type how many are left, like 1.5, and used is worked out from that. New spools you add go into what's left.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <Kpi label="Bought" value={kg(sum("bought"))} hint={spools(sum("spools"))} />
        </div>
        <Kpi label="Used" value={counted ? kg(sum("used")) : "–"} hint={hint} />
        <Kpi label="Left" value={counted ? kg(sum("left")) : "–"} hint={hint} />
      </div>
      {stock.length > 0 && (
        <ul className="mt-3 max-h-[32rem] overflow-y-auto pr-1 text-sm">
          {stock.map((f) => (
            <li key={f.key} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-ink/5 py-2">
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate font-medium">{f.colour || "Colour not known"}</span>
                <span className="block text-xs text-ink/50">
                  {filamentName(f)} · {f.spools} bought{f.used != null && `, ${Math.round((f.used / f.spool) * 100) / 100} used`}
                </span>
              </span>
              <Left key={`${f.left}-${f.bought}`} f={f} busy={busy} onSave={(left) => send({ count: f.key, left })} />
            </li>
          ))}
        </ul>
      )}
      <AddFilament busy={busy} today={data.today} onAdd={(row) => send({ addFilament: row })} />
      {bought.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium">Spools bought ({bought.reduce((s, f) => s + f.spools, 0)})</summary>
          <ul className="mt-2 max-h-96 overflow-y-auto pr-1 text-sm">
            {bought.map((f) => (
              <li key={f.id} className="flex items-center gap-3 border-b border-ink/5 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {filamentName(f)}
                    {f.colour && `, ${f.colour}`}
                  </span>
                  <span className="block text-xs text-ink/50">
                    {dateName(f.date)} · {kg(f.grams)} each
                  </span>
                </span>
                <span className="flex-none tabular-nums">{spools(f.spools)}</span>
                <Remove busy={busy} what={`${filamentName(f)} ${f.colour}`.trim()} onRemove={() => send({ removeFilament: f.id })} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

// How many spools are left of one kind. Enter or leaving the box saves it.
function Left({ f, busy, onSave }) {
  const now = f.left == null ? "" : String(Math.round((f.left / f.spool) * 100) / 100);
  const [value, setValue] = useState(now);
  const save = () => value !== "" && value !== now && onSave(Number(value) * f.spool);
  return (
    <label className="flex flex-none items-center gap-2 text-xs text-ink/50">
      <input
        type="number"
        min="0"
        max={f.bought / f.spool}
        step="0.05"
        inputMode="decimal"
        placeholder="?"
        disabled={busy}
        aria-label={`Spools left of ${filamentName(f)} ${f.colour}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="field h-9 w-20 py-1 text-right text-sm text-ink"
      />
      left
    </label>
  );
}

const EMPTY = { brand: "", material: "PLA", variety: "", colour: "", grams: "1000", spools: "1" };
function AddFilament({ busy, today, onAdd }) {
  const [row, setRow] = useState({ ...EMPTY, date: today });
  const box = (k, label, props) => <input key={k} aria-label={label} placeholder={label} value={row[k]} onChange={(e) => setRow({ ...row, [k]: e.target.value })} {...props} className={clsx(field, "min-w-0", props?.className)} />;
  const submit = async (e) => {
    e.preventDefault();
    if (await onAdd({ ...row, grams: Number(row.grams), spools: Number(row.spools) })) setRow({ ...row, colour: "", spools: "1" });
  };
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-medium">Add spools</summary>
      <form onSubmit={submit} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {box("brand", "Brand", { required: true, maxLength: 60 })}
        {box("material", "Material, like PLA", { required: true, maxLength: 60 })}
        {box("variety", "Finish, like Matte", { maxLength: 60 })}
        {box("colour", "Colour", { maxLength: 60 })}
        {box("date", "Date bought", { required: true, type: "date" })}
        <label className="flex items-center gap-2 text-xs text-ink/50">{box("grams", "Grams per spool", { required: true, type: "number", min: 1, step: 1, className: "w-full" })}g</label>
        <label className="flex items-center gap-2 text-xs text-ink/50">{box("spools", "How many spools", { required: true, type: "number", min: 1, step: 1, className: "w-full" })}spools</label>
        <AddButton busy={busy} />
      </form>
    </details>
  );
}

function AddButton({ busy }) {
  return (
    <button type="submit" disabled={busy} className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-50">
      Add
    </button>
  );
}

function Remove({ busy, what, onRemove }) {
  return (
    <button type="button" disabled={busy} aria-label={`Remove ${what}`} onClick={() => window.confirm(`Remove ${what}?`) && onRemove()} className="flex-none rounded-full p-1.5 text-ink/40 hover:text-ink disabled:opacity-50">
      <X size={14} />
    </button>
  );
}
