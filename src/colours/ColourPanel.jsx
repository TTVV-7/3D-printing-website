import { useState } from "react";
import { clsx } from "clsx";
import { Paintbrush, Palette, Sparkles, Loader2, Undo2 } from "lucide-react";
import { perColour } from "../lib/colourPrice.js";
import { Swatches } from "./Swatches.jsx";
import { EMPTY_COLOUR, coloursOf, hexOf, isFree, nameOf, MAX_COLOURS } from "./palette.js";
import { askClaude } from "./ask.js";

const MODES = [
  { key: "one", icon: Palette, name: "One colour", hint: "Pick it below" },
  { key: "parts", icon: Paintbrush, name: "Colour each part", hint: "Tap to paint" },
  { key: "claude", icon: Sparkles, name: "Let Claude colour it", hint: "Just describe it" },
];

export function ColoursUsed({ value, count }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {coloursOf(value, count).map(({ key }) => (
        <li key={key} className="flex items-center gap-1.5 rounded-full bg-white py-1 pl-1.5 pr-2.5 text-xs font-medium ring-1 ring-ink/10">
          <span className="h-4 w-4 rounded-full ring-1 ring-inset ring-ink/15" style={{ background: hexOf(key) }} />
          {nameOf(key)}
          {value.names?.[key] && <span className="font-normal text-ink/50">{value.names[key]}</span>}
        </li>
      ))}
    </ul>
  );
}

// "Ask Claude" box: a sentence in, colours for every area out.
export function ClaudeBox({ part, areas, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      const { areas: painted, base, free, names, note } = await askClaude({ part, areas, ask: value.ask });
      onChange({ ...value, mode: "claude", before: { base: value.base, areas: value.areas, free: value.free, names: value.names }, base, areas: painted, free, names, note });
    } catch (err) {
      setError(err.say || "Claude couldn't colour this one just now. You can colour it yourself, or send this as it is and I'll follow what you wrote.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2.5">
      <label className="block">
        <span className="text-xs font-medium text-ink/60">{value.note ? "Want something different?" : "How should it look?"}</span>
        <textarea
          rows={2}
          className="field mt-1 resize-none"
          value={value.ask}
          maxLength={300}
          onChange={(e) => onChange({ ...value, ask: e.target.value })}
          placeholder="e.g. Like a real one, with zebra stripes or flames on the side."
        />
      </label>
      {value.note && (
        <p className="flex items-start gap-2 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-ink/75 ring-1 ring-ink/10">
          <Sparkles size={14} className="mt-0.5 flex-none text-flame" /> {value.note}
        </p>
      )}
      {error && <p className="text-xs text-amber-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={go} disabled={busy || value.ask.trim().length < 3} className="btn h-10 bg-ink px-4 text-sm text-white hover:bg-ink-800 disabled:opacity-60">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {busy ? "Colouring…" : value.note ? "Try again" : "Colour it"}
        </button>
        {value.before && !busy && (
          <button type="button" onClick={() => onChange({ ...value, ...value.before, before: null, note: null })} className="btn-outline-dark h-10 px-4 text-sm">
            <Undo2 size={15} /> Undo
          </button>
        )}
      </div>
    </div>
  );
}

// The colour question under the model preview. `claude` is whether Claude's
// colouring is switched on (cloudflare/colour.js). `areas` is null until the
// customer goes to colour parts.
export function ColourPanel({ part, areas, value = EMPTY_COLOUR, material, claude, onChange, onOpenStudio }) {
  const modes = MODES.filter((m) => claude || m.key !== "claude");
  const pick = (mode) => {
    onChange({ ...value, mode });
    if (mode === "parts") onOpenStudio();
  };
  const painted = Object.keys(value.areas).length > 0 || isFree(value);
  return (
    <div className={clsx("rounded-xl bg-white p-3.5 ring-inset transition sm:p-4", value.base || painted ? "ring-1 ring-ink/10" : "ring-2 ring-flame")}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-display text-lg font-semibold">What colour should it be?</p>
        <p className="text-xs text-ink/50">Up to {MAX_COLOURS} colours</p>
      </div>
      <div className={clsx("mt-2.5 grid gap-1.5", modes.length === 3 ? "grid-cols-3" : "grid-cols-2")} role="radiogroup" aria-label="How to colour it">
        {modes.map(({ key, icon: Icon, name, hint }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={value.mode === key}
            onClick={() => pick(key)}
            className={clsx(
              "flex flex-col items-center justify-start gap-1 rounded-xl px-1.5 py-3 text-center text-sm font-semibold leading-tight ring-1 transition",
              value.mode === key ? "bg-ink text-white ring-ink" : "bg-paper/60 text-ink ring-ink/10 hover:ring-ink/30",
            )}
          >
            <Icon size={20} className={clsx("flex-none", value.mode !== key && "text-flame")} /> {name}
            <span className={clsx("text-xs font-normal opacity-65", modes.length === 3 && "hidden sm:block")}>{hint}</span>
          </button>
        ))}
      </div>
      <div className="mt-3.5 space-y-3">
        {value.mode === "one" && <Swatches size="named" label="Colour" material={material} anyLabel={part.coloured ? "As in my file" : undefined} value={value.base} onPick={(base) => onChange({ ...value, base })} />}
        {value.mode === "parts" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {painted ? <ColoursUsed value={value} count={areas?.count ?? 0} /> : <p className="text-xs text-ink/60">Tap each part and give it a colour.</p>}
            <button type="button" onClick={onOpenStudio} className="btn-outline-dark h-10 px-4 text-sm">
              <Paintbrush size={15} /> {painted ? "Change colours" : "Start colouring"}
            </button>
          </div>
        )}
        {value.mode === "claude" && (
          <>
            {painted && <ColoursUsed value={value} count={areas?.count ?? 0} />}
            <ClaudeBox part={part} areas={areas} value={value} onChange={onChange} />
          </>
        )}
        {value.mode !== "one" && painted && (
          <p className="text-xs leading-relaxed text-ink/50">
            Black and white are free, and each other colour adds ${perColour(material)} to the order, however many copies you get. The price below includes it.
          </p>
        )}
      </div>
    </div>
  );
}
