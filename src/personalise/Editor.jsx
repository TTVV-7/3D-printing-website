import { useEffect, useMemo, useRef, useState } from "react";
import { X, Type, ImagePlus, Trash2, AlertTriangle, Loader2, Check } from "lucide-react";
import { clsx } from "clsx";
import { personalise as cfg } from "../../site.config.js";
import { FONTS } from "../stickers/fonts.js";
import { hexOf as paletteHex } from "../colours/palette.js";
import { newTextItem, newImageItem, isEmpty, canUseColour, sizeWarning, colourName, coloursUsed } from "./model.js";
import { modelScale } from "./units.js";
import { ensureFonts, textArt, imageArt } from "./art.js";

// Text and images on the customer's own model, as a preview for me to set up
// in the slicer. Opened from the instant estimate; loaded only then.
// `value` is {partColour, items, art: {[id]: {canvas, aspect, thinnest, empty, file?, note?}}}.

const swatches = [...cfg.filaments, cfg.other];
const hexOf = (key) => (key === cfg.other.key ? cfg.other.hex : paletteHex(key));
let nextId = 1;
const newId = () => `p${Date.now().toString(36)}${nextId++}`;

function Swatches({ value, onPick, isAllowed = () => true, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {swatches.map((s) => {
        const allowed = isAllowed(s.key);
        return (
          <button
            key={s.key}
            type="button"
            role="radio"
            aria-checked={value === s.key}
            aria-label={s.name}
            title={allowed ? s.name : `${s.name}: up to ${cfg.maxColours} colours per part`}
            disabled={!allowed}
            onClick={() => onPick(s.key)}
            className={clsx(
              "h-7 w-7 rounded-full ring-1 ring-inset ring-ink/15 transition",
              value === s.key && "outline outline-2 outline-offset-2 outline-flame",
              !allowed && "cursor-not-allowed opacity-25",
              s.key === cfg.other.key && "bg-[conic-gradient(#dc2626,#facc15,#16a34a,#2563eb,#dc2626)]",
            )}
            style={s.key === cfg.other.key ? undefined : { background: s.hex }}
          />
        );
      })}
    </div>
  );
}

export default function Editor({ part, value, onDone }) {
  const canvasRef = useRef(null);
  const stage = useRef(null);
  const fileInput = useRef(null);
  const [partColour, setPartColour] = useState(value?.partColour ?? cfg.defaultPartColour);
  const [items, setItems] = useState(value?.items ?? []);
  const [art, setArt] = useState(value?.art ?? {});
  const [selected, setSelected] = useState(value?.items?.[0]?.id ?? null);
  const [busy, setBusy] = useState(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [stageReady, setStageReady] = useState(false);

  const scale = modelScale(part.inches);
  const largest = Math.max(...part.measure.size);
  const current = items.find((it) => it.id === selected) ?? null;

  const update = (id, patch) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  // Mount the 3D stage once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { mountEditor } = await import("./EditorScene.js");
        if (cancelled) return;
        stage.current = mountEditor(canvasRef.current, {
          geometries: part.geometries,
          scale,
          onPlace: (id, at) => update(id, at),
        });
        stage.current.setPartColour(hexOf(partColour));
        setStageReady(true);
      } catch (err) {
        console.warn("editor 3D skipped:", err);
        setFailed(true);
      }
    })();
    ensureFonts().then(() => !cancelled && setFontsReady(true));
    return () => {
      cancelled = true;
      stage.current?.dispose();
      stage.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape and the close buttons keep what's been done (same as Done), so
  // nothing is lost by closing; Remove is how to take items off.
  const latest = useRef(null);
  latest.current = () => onDone({ partColour, items, art });
  const close = () => latest.current();
  // Close on Escape; keep the page behind from scrolling.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && latest.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, []);

  // Text artwork follows the text and font (once the fonts have loaded).
  useEffect(() => {
    if (!fontsReady) return;
    const next = {};
    for (const it of items) {
      if (it.type !== "text") continue;
      const key = `${it.text}\u0000${it.font}`;
      if (art[it.id]?.key === key) continue;
      next[it.id] = isEmpty(it) ? { key, empty: true, canvas: null, aspect: it.aspect, thinnest: it.thinnest } : { key, ...textArt(it.text.trim(), it.font) };
    }
    if (Object.keys(next).length) {
      setArt((a) => ({ ...a, ...next }));
      setItems((list) => list.map((it) => (next[it.id] && !next[it.id].empty ? { ...it, aspect: next[it.id].aspect, thinnest: next[it.id].thinnest } : it)));
    }
  }, [items, fontsReady, art]);

  // Push every item to the stage when it or its artwork changes.
  useEffect(() => {
    if (!stage.current) return;
    for (const it of items) stage.current.setItem(it, art[it.id] ?? null, hexOf(it.colour));
  }, [items, art, stageReady]);
  useEffect(() => stage.current?.select(selected), [selected, stageReady]);
  useEffect(() => stage.current?.setPartColour(hexOf(partColour)), [partColour]);

  function addText() {
    const it = { ...newTextItem(newId()), text: "Your text", widthMm: Math.min(40, Math.round(largest * 0.6)) };
    setItems((l) => [...l, it]);
    setSelected(it.id);
  }

  async function addImage(file) {
    if (!file) return;
    setBusy(`Preparing ${file.name}…`);
    try {
      const a = await imageArt(file);
      if (a.empty) throw new Error("empty");
      const it = { ...newImageItem(newId(), { fileName: file.name, aspect: a.aspect, thinnest: a.thinnest }), widthMm: Math.min(30, Math.round(largest * 0.5)) };
      setArt((m) => ({ ...m, [it.id]: { ...a, file } }));
      setItems((l) => [...l, it]);
      setSelected(it.id);
    } catch {
      alert("Couldn't use that picture. Try a PNG or JPG with a clear subject.");
    } finally {
      setBusy(null);
    }
  }

  function remove(id) {
    stage.current?.removeItem(id);
    setItems((l) => l.filter((it) => it.id !== id));
    setArt(({ [id]: _, ...rest }) => rest);
    if (selected === id) setSelected(null);
  }

  const used = coloursUsed(partColour, items);
  const warning = current ? sizeWarning(current, cfg) : null;
  const partAllowed = (key) => coloursUsed(key, items).length <= cfg.maxColours;
  const itemLabel = (it) => (it.type === "text" ? it.text.trim() || "Empty text" : it.fileName);

  const done = () => onDone({ partColour, items, art });
  const placingHint = useMemo(() => (current && !current.point ? "Tap the model where it should go" : null), [current]);

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-ink/60 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Add text or image">
      <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(44rem,100%)] sm:max-w-5xl sm:rounded-2xl lg:flex-row">
        <div className="relative h-[45vh] flex-none bg-white lg:h-auto lg:flex-1">
          <canvas ref={canvasRef} className="h-full w-full touch-none" aria-label={`3D preview of ${part.file.name}`} />
          {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-ink/60">Your browser can't show the 3D preview.</p>}
          {placingHint && (
            <p className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-ink px-3 py-1 text-xs font-medium text-white">{placingHint}</p>
          )}
          <p className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-ink/40">Drag the selected item to move it · drag elsewhere to turn</p>
          {busy && (
            <p className="absolute inset-x-0 top-12 mx-auto flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1 text-xs shadow">
              <Loader2 size={13} className="animate-spin" /> {busy}
            </p>
          )}
          <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-white p-1.5 shadow ring-1 ring-ink/10 lg:hidden">
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col border-t border-ink/10 lg:w-96 lg:flex-none lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="font-display text-lg font-semibold">Add text or image</h2>
            <button type="button" onClick={close} aria-label="Close" className="hidden rounded-full p-1 hover:bg-ink/5 lg:block">
              <X size={18} />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3 text-sm">
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink/60">Part colour: {colourName(partColour, cfg)}</p>
              <Swatches label="Part colour" value={partColour} onPick={setPartColour} isAllowed={partAllowed} />
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={addText} className="btn btn-outline-dark flex-1 !px-3 !py-2 text-sm">
                <Type size={15} /> Add text
              </button>
              <button type="button" onClick={() => fileInput.current?.click()} className="btn btn-outline-dark flex-1 !px-3 !py-2 text-sm">
                <ImagePlus size={15} /> Add image
              </button>
              <input
                ref={fileInput}
                type="file"
                accept=".png,.jpg,.jpeg,.svg,.webp"
                className="hidden"
                onChange={(e) => {
                  addImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            {items.length > 0 && (
              <ul className="space-y-1" aria-label="Items">
                {items.map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(it.id)}
                      className={clsx(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left",
                        it.id === selected ? "bg-flame-100/70 font-medium" : "hover:bg-ink/5",
                      )}
                    >
                      {it.type === "text" ? <Type size={14} /> : <ImagePlus size={14} />}
                      <span className="min-w-0 flex-1 truncate">{itemLabel(it)}</span>
                      {!it.point && <span className="text-[11px] text-ink/45">not placed</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {current && (
              <div className="space-y-3 rounded-xl bg-paper/70 p-3">
                {current.type === "text" ? (
                  <>
                    <label className="block">
                      <span className="text-xs font-medium text-ink/60">Text</span>
                      <input
                        value={current.text}
                        onChange={(e) => update(current.id, { text: e.target.value })}
                        maxLength={60}
                        className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-ink/60">Font</span>
                      <select
                        value={current.font}
                        onChange={(e) => update(current.id, { font: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
                        style={{ fontFamily: `"${current.font}"` }}
                      >
                        {FONTS.map((f) => (
                          <option key={f.family} value={f.family} style={{ fontFamily: `"${f.family}"` }}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : (
                  <div>
                    <p className="truncate text-xs font-medium text-ink/60">{current.fileName}</p>
                    {art[current.id]?.note && <p className="mt-1 text-xs text-amber-700">{art[current.id].note}</p>}
                  </div>
                )}

                <label className="block">
                  <span className="text-xs font-medium text-ink/60">Size: ~{Math.round(current.widthMm)} mm wide</span>
                  <input
                    type="range"
                    min={5}
                    max={Math.max(10, Math.ceil(largest))}
                    step={1}
                    value={current.widthMm}
                    onChange={(e) => update(current.id, { widthMm: Number(e.target.value) })}
                    className="mt-1 w-full accent-flame"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-ink/60">Rotation: {Math.round(current.rotationDeg)}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={current.rotationDeg}
                    onChange={(e) => update(current.id, { rotationDeg: Number(e.target.value) })}
                    className="mt-1 w-full accent-flame"
                  />
                </label>

                <div>
                  <span className="text-xs font-medium text-ink/60">Finish</span>
                  <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg bg-white p-1 ring-1 ring-ink/10" role="radiogroup" aria-label="Finish">
                    {[
                      ["emboss", "Emboss", "Raised, part colour"],
                      ["colour", "Colour", "Flat, second colour"],
                    ].map(([key, name, hint]) => {
                      const allowed = key === "emboss" || canUseColour(partColour, items, current.id, current.colour, cfg);
                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={current.finish === key}
                          disabled={!allowed}
                          onClick={() => update(current.id, { finish: key })}
                          className={clsx(
                            "rounded-md px-2 py-1.5 text-left",
                            current.finish === key ? "bg-ink text-white" : "hover:bg-ink/5",
                            !allowed && "cursor-not-allowed opacity-40",
                          )}
                        >
                          <span className="block text-sm font-medium">{name}</span>
                          <span className={clsx("block text-[11px]", current.finish === key ? "text-white/70" : "text-ink/50")}>{hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {current.finish === "colour" && (
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-ink/60">Colour: {colourName(current.colour, cfg)}</p>
                    <Swatches
                      label="Item colour"
                      value={current.colour}
                      onPick={(key) => update(current.id, { colour: key })}
                      isAllowed={(key) => canUseColour(partColour, items, current.id, key, cfg)}
                    />
                    <p className="mt-1.5 text-[11px] text-ink/50">Up to {cfg.maxColours} colours per part.</p>
                  </div>
                )}

                {warning && (
                  <p className="flex items-start gap-1.5 text-xs text-amber-700">
                    <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" /> {warning}
                  </p>
                )}

                <button type="button" onClick={() => remove(current.id)} className="flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline">
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-ink/10 px-4 py-3">
            <p className="mb-2 text-[11px] leading-relaxed text-ink/55">Preview: I'll set this up in the slicer and check it with you before printing.</p>
            <button type="button" onClick={done} className="btn btn-primary w-full !py-2.5">
              <Check size={16} /> Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
