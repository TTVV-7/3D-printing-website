import { useEffect, useRef, useState } from "react";
import { X, Undo2, RotateCcw, Check } from "lucide-react";
import { Swatches } from "./Swatches.jsx";
import { ColoursUsed, ClaudeBox } from "./ColourPanel.jsx";
import { FILAMENTS, MAX_COLOURS, areaColour, coloursOf, hexOf, nameOf } from "./palette.js";
import { mountStudio } from "./StudioScene.js";

// Full-screen colouring: pick a colour, tap the parts that should have it.
export default function Studio({ part, areas, value, onChange, onClose }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const tap = useRef(null);
  const [brush, setBrush] = useState("yellow");
  const [matching, setMatching] = useState(true);
  const [past, setPast] = useState([]);
  const v = { ...value, mode: value.mode === "one" ? "parts" : value.mode };

  const change = (next) => {
    setPast((p) => [...p.slice(-30), value]);
    onChange(next);
  };
  const used = coloursOf(v, areas.count).map((c) => c.key).filter(Boolean);
  tap.current = (id) => {
    if (!used.includes(brush) && used.length >= MAX_COLOURS) return;
    const ids = matching ? areas.twins[id] : [id];
    change({ ...v, note: null, names: null, areas: { ...v.areas, ...Object.fromEntries(ids.map((i) => [i, brush])) } });
  };

  useEffect(() => {
    stage.current = mountStudio(canvas.current, { geometries: part.geometries, areas, onTap: (id) => tap.current(id) });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      stage.current.dispose();
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => stage.current?.paint((id) => hexOf(areaColour(v, id))));

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-ink/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Colour your model">
      <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(42rem,100%)] sm:max-w-5xl sm:rounded-2xl lg:flex-row">
        <div className="relative min-h-0 flex-1 bg-gradient-to-b from-paper to-white">
          <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" aria-label={`3D model of ${part.file.name}`} />
          <p className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-white">
            <span className="h-3.5 w-3.5 rounded-full ring-1 ring-white/40" style={{ background: hexOf(brush) }} />
            Tap a part to make it {nameOf(brush).toLowerCase()}
          </p>
          <div className="absolute bottom-3 left-3 flex gap-2">
            <button type="button" disabled={!past.length} onClick={() => { onChange(past.at(-1)); setPast((p) => p.slice(0, -1)); }} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-medium shadow ring-1 ring-ink/10 disabled:opacity-40">
              <Undo2 size={14} /> Undo
            </button>
            <button type="button" onClick={() => change({ ...v, areas: {}, base: "", note: null, names: null })} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-medium shadow ring-1 ring-ink/10">
              <RotateCcw size={14} /> Start over
            </button>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-white p-2 shadow ring-1 ring-ink/10 lg:hidden"><X size={18} /></button>
        </div>
        <div className="flex max-h-[56%] flex-none flex-col border-t border-ink/10 text-sm lg:max-h-none lg:w-[22rem] lg:border-l lg:border-t-0">
          <div className="hidden items-center justify-between px-5 pt-5 lg:flex">
            <h2 className="font-display text-lg font-semibold">Colour your model</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-ink/5"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 lg:px-5">
            <div>
              <p className="mb-2 text-xs font-medium text-ink/60">Pick a colour, then tap the model</p>
              <Swatches label="Colour to paint with" value={brush} onPick={setBrush} any={false} isAllowed={() => true} />
            </div>
            <label className="flex items-center gap-2.5">
              <input type="checkbox" checked={matching} onChange={() => setMatching((m) => !m)} className="h-4 w-4 accent-flame" />
              Colour matching parts together
            </label>
            {used.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-ink/60">{used.length} of {MAX_COLOURS} colours used</p>
                <ColoursUsed value={v} count={areas.count} />
              </div>
            )}
            <div className="rounded-xl bg-paper/70 p-3.5">
              <p className="mb-2 font-medium">Or let Claude colour it</p>
              <ClaudeBox part={part} areas={areas} value={v} onChange={onChange} />
            </div>
          </div>
          <div className="border-t border-ink/10 p-4">
            <button type="button" onClick={onClose} className="btn-primary w-full"><Check size={17} /> Use these colours</button>
          </div>
        </div>
      </div>
    </div>
  );
}
