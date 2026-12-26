import { useEffect, useRef, useState } from "react";
import { X, Undo2, RotateCcw, Check, PaintBucket } from "lucide-react";
import { perColour } from "../lib/colourPrice.js";
import { Swatches } from "./Swatches.jsx";
import { ColoursUsed, ClaudeBox } from "./ColourPanel.jsx";
import { MAX_COLOURS, areaColour, coloursOf, hexOf, isFree, nameOf, settle } from "./palette.js";
import { mountStudio } from "./StudioScene.js";
import { paintOf } from "./paint.js";
import { freePaint } from "./free.js";

// Full-screen colouring: pick a colour, tap the parts that should have it.
// Works on a copy; `onDone` gets it when they close (any way they close), so
// the price is only worked out once, not at every tap.
export default function Studio({ part, areas, value, material, claude, onDone }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const tap = useRef(null);
  const [v, setV] = useState({ ...value, mode: value.mode === "one" ? "parts" : value.mode });
  const [brush, setBrush] = useState(value.free?.colours[0] ?? (value.base === "red" ? "black" : "red"));
  const [matching, setMatching] = useState(areas.kind === "parts");
  const [past, setPast] = useState([]);
  const [failed, setFailed] = useState(false);

  const change = (next) => {
    setPast((p) => [...p.slice(-30), v]);
    setV(next);
  };
  const paint = (next) => change({ ...v, note: null, names: null, before: null, ...next });
  const used = coloursOf(v, areas.count).map((c) => c.key).filter(Boolean);
  const full = used.length >= MAX_COLOURS;
  tap.current = (id) => {
    if (!used.includes(brush) && full) return;
    const ids = matching ? areas.twins(id) : [id];
    if (isFree(v)) {
      const { base, steps, scale } = v.free;
      return paint({ free: freePaint(part.geometries, areas, { base, scale, steps: [...steps, { colour: brush, fill: true, areas: ids }] }) });
    }
    paint({ areas: { ...v.areas, ...Object.fromEntries(ids.map((i) => [i, brush])) } });
  };
  const close = useRef(null);
  close.current = () => onDone(settle(v, areas.count));

  useEffect(() => {
    try {
      stage.current = mountStudio(canvas.current, { geometries: part.geometries, areas, onTap: (id) => tap.current(id) });
    } catch (err) {
      console.warn("colouring in 3D skipped:", err);
      setFailed(true);
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      stage.current?.dispose();
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => stage.current?.paint(paintOf(v, areas) ?? { ids: areas.ids, hexFor: (id) => hexOf(areaColour(v, id)) }), [v, areas]);

  const pill = "flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-medium shadow ring-1 ring-ink/10 disabled:opacity-40";
  const blocked = full && !used.includes(brush);
  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-ink/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Colour your model">
      <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(42rem,100%)] sm:max-w-5xl sm:rounded-2xl lg:flex-row">
        <div className="relative min-h-0 flex-1 bg-gradient-to-b from-paper to-white">
          <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" aria-label={`3D model of ${part.file.name}`} />
          <p className="pointer-events-none absolute left-3 right-14 top-3 flex lg:right-3">
            <span className="flex items-center gap-2 rounded-2xl bg-ink px-3 py-1.5 text-xs font-medium text-white">
              {!blocked && !failed && <span className="h-3.5 w-3.5 flex-none rounded-full ring-1 ring-white/40" style={{ background: hexOf(brush) }} />}
              {failed
                ? "The 3D view didn't load here. Describe the colours in your request instead."
                : blocked
                  ? `That's all ${MAX_COLOURS} colours. Pick one you've used`
                  : `Tap a part to make it ${nameOf(brush).toLowerCase()}`}
            </span>
          </p>
          <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
            <button type="button" disabled={!past.length} onClick={() => { setV(past.at(-1)); setPast((p) => p.slice(0, -1)); }} className={pill}>
              <Undo2 size={14} /> Undo
            </button>
            <button type="button" onClick={() => paint({ areas: {}, base: brush, free: null })} className={pill}>
              <PaintBucket size={14} /> Paint it all {nameOf(brush).toLowerCase()}
            </button>
            <button type="button" onClick={() => paint({ areas: {}, base: "", free: null })} className={pill}>
              <RotateCcw size={14} /> Start over
            </button>
          </div>
          <button type="button" onClick={() => close.current()} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-white p-2 shadow ring-1 ring-ink/10 lg:hidden"><X size={18} /></button>
        </div>
        <div className="flex max-h-[56%] flex-none flex-col border-t border-ink/10 text-sm lg:max-h-none lg:w-[22rem] lg:border-l lg:border-t-0">
          <div className="hidden items-center justify-between px-5 pt-5 lg:flex">
            <h2 className="font-display text-lg font-semibold">Colour your model</h2>
            <button type="button" onClick={() => close.current()} aria-label="Close" className="rounded-full p-1 hover:bg-ink/5"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 lg:px-5">
            <div>
              <p className="mb-2 text-xs font-medium text-ink/60">Pick a colour, then tap the model</p>
              <Swatches label="Colour to paint with" value={brush} onPick={setBrush} any={false} also={used} />
              <p className="mt-2 text-xs text-ink/50">Black and white are free. Any other colour is +${perColour(material)} each, once per order.</p>
            </div>
            {areas.count === 1 ? (
              <p className="rounded-xl bg-paper/70 p-3.5 text-xs leading-relaxed text-ink/70">
                {claude
                  ? "This model is one smooth piece, so a tap colours all of it. Claude can paint stripes, patterns and details on it below."
                  : "This model is one smooth piece, so it takes a single colour here. If you'd like more, say where in your description and I'll set it up."}
              </p>
            ) : (
              <label className="flex items-center gap-2.5">
                <input type="checkbox" checked={matching} onChange={() => setMatching((m) => !m)} className="h-4 w-4 accent-flame" />
                Colour matching parts together
              </label>
            )}
            {used.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-ink/60">{used.length} of {MAX_COLOURS} colours used</p>
                <ColoursUsed value={v} count={areas.count} />
              </div>
            )}
            {claude && (
              <div className="rounded-xl bg-paper/70 p-3.5">
                <p className="mb-2 font-medium">Or let Claude colour it</p>
                <ClaudeBox part={part} areas={areas} value={v} onChange={setV} />
              </div>
            )}
          </div>
          <div className="border-t border-ink/10 p-4">
            <button type="button" onClick={() => close.current()} className="btn-primary w-full"><Check size={17} /> Use these colours</button>
          </div>
        </div>
      </div>
    </div>
  );
}
