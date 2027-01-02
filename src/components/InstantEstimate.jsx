import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, AlertCircle, BadgeCheck, Calculator, Copy, Paintbrush, Type } from "lucide-react";
import { clsx } from "clsx";
import { estimate as cfg, personalise as personaliseCfg } from "../../site.config.js";
import { ColourPanel, ColoursUsed } from "../colours/ColourPanel.jsx";
import { Swatches } from "../colours/Swatches.jsx";
import { EMPTY_COLOUR, hexOf as paletteHex } from "../colours/palette.js";
import { colourFee } from "../lib/colourPrice.js";
import { areasOf, colourCount, coloursPicked } from "../colours/useColouredFiles.js";
import { FINE_NOZZLE } from "../lib/firmPrice.js";
import { useClaudeColours } from "../colours/ask.js";

const MESH_EXTENSIONS = [".stl", ".3mf"];
const INCH = 25.4;

export const fileKey = (f) => `${f.name}-${f.size}`;
const isMesh = (f) => MESH_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext));

// Measures every STL / 3MF in `files` once and works out the order estimate.
// A part's status is "loading", "ok", "error" (can't be read) or "stale" (the
// code didn't load: offline, or the site was updated since the page opened).
// Returns { parts, order, toggleInches } where `order` is null until something
// measurable is attached and each measured part carries its `geometries` for
// the preview. three.js and the maths load on the first model only.
export function useInstantEstimate(files, options, colours = {}) {
  const [lib, setLib] = useState(null);
  const [measures, setMeasures] = useState({}); // key -> { status, measure, geometries }
  const [inches, setInches] = useState({}); // key -> true when the user says so

  const meshes = files.filter(isMesh);

  useEffect(() => {
    const todo = meshes.filter((f) => !measures[fileKey(f)] || measures[fileKey(f)].status === "stale");
    if (!todo.length) return;
    setMeasures((m) => ({ ...m, ...Object.fromEntries(todo.map((f) => [fileKey(f), { status: "loading" }])) }));

    (async () => {
      const mod = lib || (await import("../lib/meshEstimate.js").catch(() => null));
      if (!mod) return setMeasures((m) => ({ ...m, ...Object.fromEntries(todo.map((f) => [fileKey(f), { status: "stale" }])) }));
      setLib(mod);
      for (const f of todo) {
        let result;
        try {
          result = { status: "ok", ...(await mod.measureFile(f)) };
        } catch {
          result = { status: "error" };
        }
        setMeasures((m) => ({ ...m, [fileKey(f)]: result }));
      }
    })();
    // measures is read only to skip files already started.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  return useMemo(() => {
    const parts = meshes.map((f) => {
      const key = fileKey(f);
      const entry = measures[key] || { status: "loading" };
      if (entry.status !== "ok" || !lib) return { file: f, key, status: entry.status };
      const measure = lib.scaleMeasure(entry.measure, inches[key] ? INCH : 1);
      return {
        file: f, key, status: "ok", measure, geometries: entry.geometries, coloured: entry.coloured, fileColours: entry.colours ?? null,
        checks: lib.checkMeasure(measure, cfg), inches: !!inches[key],
      };
    });
    const priced = parts.filter((p) => p.status === "ok" && !p.checks.unreliable);
    const order = lib && priced.length ? lib.estimateOrder(priced, { ...options, colourFee: colourFee(priced.flatMap((p) => coloursPicked(p, colours[p.key]) ?? p.fileColours ?? []), options.material) }, cfg) : null;
    const toggleInches = (key) => setInches((s) => ({ ...s, [key]: !s[key] }));
    return { parts, order, toggleInches };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, measures, inches, lib, colours, options.material, options.quality, options.quantity]);
}

const fmtSize = (size) => size.map((d) => (d < 10 ? d.toFixed(1) : Math.round(d))).join(" × ") + " mm";
const fmtMoney = (n) => `$${Math.round(n)}`;

// The spinning model. Mounts three.js once, then swaps in whichever part is
// selected. If WebGL isn't available the box simply has no preview.
// What the preview draws of the customer's text and images on `part`.
function decorationOf(part, value) {
  const items = value?.items?.filter((it) => it.type !== "text" || it.text.trim()) ?? [];
  if (!items.length) return null;
  const hexOf = (key) => (key === personaliseCfg.other.key ? personaliseCfg.other.hex : paletteHex(key));
  return {
    partHex: hexOf(value.partColour),
    scale: part.inches ? 25.4 : 1,
    entries: items.map((item) => ({ item, art: value.art[item.id], hex: hexOf(item.colour) })),
  };
}

function Preview({ part, personalised, areas, colour, children }) {
  // Rebuilt only when the model or its text and images change, not on every
  // keystroke in the form.
  const decoration = useMemo(
    () => (part ? decorationOf(part, personalised) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [part?.key, part?.geometries, part?.inches, personalised],
  );
  const canvasRef = useRef(null);
  const stage = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try {
        const { mountPreview } = await import("./PreviewScene.js");
        if (cancelled || !canvasRef.current) return;
        const s = mountPreview(canvasRef.current, { reducedMotion });
        if (cancelled) return s.dispose();
        stage.current = s;
        setReady(true);
      } catch (err) {
        console.warn("3D preview skipped:", err);
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !part) return;
    let live = true;
    import("../colours/paint.js").then(({ paintOf }) => live && stage.current?.show(part.geometries, decoration, paintOf(colour, areas)));
    return () => {
      live = false;
    };
  }, [ready, part?.key, part?.geometries, decoration, areas, colour]);

  if (failed) return null;
  return (
    <div className="relative mb-3 h-48 overflow-hidden rounded-xl bg-white ring-1 ring-ink/5 sm:h-56">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        aria-label={part ? `3D preview of ${part.file.name}` : "3D preview"}
      />
      {(!ready || !part) && (
        <Loader2 size={20} className="absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 animate-spin text-ink/25" />
      )}
      {ready && part && (
        <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-ink/35">Drag to rotate</span>
      )}
      {ready && part && children}
    </div>
  );
}

// Opens the personalise editor (src/personalise/), loaded on first use.
function PersonaliseButton({ part, value, onChange }) {
  const [Editor, setEditor] = useState(null);
  const [open, setOpen] = useState(false);
  const count = value?.items?.filter((it) => it.type !== "text" || it.text.trim()).length ?? 0;
  async function start() {
    if (!Editor) {
      const mod = await import("../personalise/Editor.jsx");
      setEditor(() => mod.default);
    }
    setOpen(true);
  }
  return (
    <>
      <button
        type="button"
        onClick={start}
        className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow ring-1 ring-ink/10 hover:ring-flame"
      >
        <Type size={13} className="text-flame" />
        {count ? `Edit text and images (${count})` : "Add text or image"}
      </button>
      {open && Editor && (
        <Editor
          part={part}
          value={value}
          onClose={() => setOpen(false)}
          onDone={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function PartRow({ part, onToggleInches, selected, onSelect, colour, onColour, onPaint }) {
  if (part.status === "loading") {
    return (
      <li className="flex items-center gap-2 text-ink/55">
        <Loader2 size={13} className="animate-spin" /> Measuring {part.file.name}…
      </li>
    );
  }
  if (part.status === "stale") {
    return (
      <li className="flex items-start gap-1.5 text-amber-700">
        <AlertCircle size={13} className="mt-0.5 flex-shrink-0" />
        <span>
          The instant estimate didn't load for {part.file.name}.{" "}
          <button type="button" onClick={() => location.reload()} className="font-semibold underline underline-offset-4">Refresh the page</button>{" "}
          and add the file again, or send this as it is and I'll price it by hand.
        </span>
      </li>
    );
  }
  if (part.status === "error") {
    return (
      <li className="flex items-start gap-1.5 text-amber-700">
        <AlertCircle size={13} className="mt-0.5 flex-shrink-0" />
        Couldn't read {part.file.name}. I'll price it by hand.
      </li>
    );
  }

  const { measure, checks } = part;
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        {onSelect ? (
          <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={clsx(
              "truncate text-left font-medium underline-offset-4",
              selected ? "text-flame" : "hover:underline",
            )}
          >
            {part.file.name}
          </button>
        ) : (
          <span className="truncate font-medium">{part.file.name}</span>
        )}
        <span className="text-xs text-ink/50">{fmtSize(measure.size)}</span>
      </div>
      {onColour && (
        <div className="space-y-1.5 pb-1 pt-0.5">
          {!colour || colour.mode === "one" ? (
            <Swatches size="sm" label={`Colour of ${part.file.name}`} anyLabel={part.coloured ? "As in my file" : undefined} value={colour?.base ?? ""} onPick={onColour} />
          ) : (
            <ColoursUsed value={colour} count={areasOf(part).count} />
          )}
          <p className="flex gap-4 text-xs font-medium text-ink/60">
            <button type="button" onClick={onPaint} className="flex items-center gap-1.5 underline-offset-4 hover:text-flame hover:underline">
              <Paintbrush size={12} /> Colour its parts
            </button>
            {colour && colour.mode !== "one" && (
              <button type="button" onClick={() => onColour("")} className="underline-offset-4 hover:text-flame hover:underline">Back to one colour</button>
            )}
          </p>
        </div>
      )}
      {(checks.tiny || part.inches) && (
        <label className="flex items-center gap-2 text-xs text-ink/60">
          <input type="checkbox" checked={part.inches} onChange={() => onToggleInches(part.key)} className="accent-flame" />
          {part.inches ? "Model is in inches" : "This looks tiny. Was it modelled in inches?"}
        </label>
      )}
      {checks.unreliable && (
        <p className="flex items-start gap-1.5 text-xs text-amber-700">
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          The mesh has gaps, so it can't be measured reliably. I'll price this one by hand.
        </p>
      )}
      {checks.tooBig && (
        <p className="flex items-start gap-1.5 text-xs text-amber-700">
          <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
          Bigger than the {cfg.maxSizeMm} mm build plate. It may need splitting into pieces, which I'll quote separately.
        </p>
      )}
    </li>
  );
}

// Ballpark price under the file drop, replaced by a firm price once the real
// slicer has been over the files (`firm`, from src/lib/useFirmPrice.js). When
// it can't be, the request goes through the normal review and the customer
// gets a firm quote by email.
// `children` are the material / quality / quantity fields, shown inside the box
// so changing them visibly moves the price. `onQuantity` sets the quantity.
export function InstantEstimate({ estimate, firm, material, quality, onQuantity, personalise, onPersonalise, colours = {}, onColour, children }) {
  const { parts, toggleInches } = estimate;
  const isFirm = firm?.state === "firm";
  const working = firm?.state === "working";
  const order = isFirm ? firm.order : estimate.order;
  const [selectedKey, setSelectedKey] = useState(null);
  const [Studio, setStudio] = useState(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const claude = useClaudeColours(parts.length > 0);
  if (!parts.length) return null;

  // Preview the chosen part, or the first one that's been read.
  const viewable = parts.filter((p) => p.status === "ok");
  const shown = viewable.find((p) => p.key === selectedKey) || viewable[0];

  const colour = (shown && colours[shown.key]) || EMPTY_COLOUR;
  const setColour = (v) => onColour(shown.key, v);
  // The areas that can take a colour, once they're needed.
  const areas = shown && (studioOpen || colour.mode !== "one") ? areasOf(shown) : null;
  const several = viewable.length > 1;
  const nColours = Math.max(1, ...viewable.map((p) => colourCount(p, colours[p.key])));
  async function openStudio() {
    if (!Studio) {
      const mod = await import("../colours/Studio.jsx");
      setStudio(() => mod.default);
    }
    setStudioOpen(true);
  }

  const materialName = cfg.materials[material] ? material : cfg.defaultMaterial;
  // "Extra fine 0.08mm" -> "extra fine", "Adaptive" -> "adaptive".
  const qualityName = quality === FINE_NOZZLE ? "fine detail (0.2 mm nozzle)" : quality ? quality.replace(/\s*[\d.]+mm$/, "").toLowerCase() : "standard";

  return (
    <div className="rounded-2xl border border-ink/10 bg-paper/60 p-4 text-sm" aria-live="polite">
      <p className="flex items-center gap-2 font-medium text-ink/75">
        {isFirm ? <BadgeCheck size={15} className="text-flame" /> : <Calculator size={15} className="text-flame" />}
        {isFirm ? "Your firm price" : "Instant estimate"}
      </p>

      <div className="mt-3">
        {viewable.length > 0 && (
          <Preview part={shown} personalised={personalise?.[shown.key]} areas={areas} colour={colour}>
            {onPersonalise && (
              <PersonaliseButton key={shown.key} part={shown} value={personalise?.[shown.key]} onChange={(v) => onPersonalise(shown.key, v)} />
            )}
            {onColour && (
              <button type="button" onClick={openStudio} className="absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-flame px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-flame-600">
                <Paintbrush size={13} /> Colour it
              </button>
            )}
          </Preview>
        )}
        <ul className="space-y-2.5">
          {parts.map((p) => (
            <PartRow
              key={p.key}
              part={p}
              onToggleInches={toggleInches}
              selected={p === shown}
              // Only worth a button when there's more than one to pick from.
              onSelect={several && p.status === "ok" ? () => setSelectedKey(p.key) : null}
              colour={colours[p.key]}
              onColour={several && onColour && p.status === "ok" ? (base) => { onColour(p.key, { ...EMPTY_COLOUR, base }); setSelectedKey(p.key); } : null}
              onPaint={() => { setSelectedKey(p.key); openStudio(); }}
            />
          ))}
        </ul>
      </div>

      {children && <div className="mt-4 border-t border-ink/10 pt-4">{children}</div>}

      {onColour && shown && !several && (
        <div className="mt-4">
          <ColourPanel key={shown.key} part={shown} areas={areas} value={colour} material={material} claude={claude} onChange={setColour} onOpenStudio={openStudio} />
        </div>
      )}
      {studioOpen && Studio && <Studio part={shown} areas={areas} value={colour} material={material} claude={claude} onDone={(v) => { setColour(v); setStudioOpen(false); }} />}

      {order && (
        <div className="mt-4 border-t border-ink/10 pt-3">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-display text-2xl font-semibold">
              {order.low === order.high ? fmtMoney(order.low) : `${fmtMoney(order.low)}–${fmtMoney(order.high)}`}
              {working && (
                <span className="ml-3 inline-flex items-center gap-2 rounded-full bg-flame px-3 py-1 align-middle font-sans text-xs font-semibold text-white">
                  <Loader2 size={15} className="animate-spin" /> Slicing
                </span>
              )}
            </span>
            <span className="text-xs text-ink/50">
              {!isFirm && "~"}{Math.max(1, Math.round(order.grams))} g · {!isFirm && "~"}{order.hours < 1 ? `${Math.max(1, Math.round(order.hours * 60))} min` : `${order.hours.toFixed(1)} h`} printing
            </span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink/55">
            {materialName}{isFirm && order.colours > 1 ? ` in ${order.colours} colours` : nColours > 1 ? ` in ${nColours} colours` : ""}{order.colourFee > 0 && ` (colour +${fmtMoney(order.colourFee)})`}, {qualityName === "adaptive" ? "adaptive layer height" : quality === FINE_NOZZLE ? qualityName : `${qualityName} quality`}, {order.quantity} {order.quantity === 1 ? "copy" : "copies"}
            {order.discount > 0 && ` (${Math.round(order.discount * 100)}% bulk discount)`}. CAD before tax and shipping.
          </p>
          {order.belowMinimum && (
            <div className="mt-3 flex items-start gap-1.5 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-ink/70 ring-1 ring-ink/5">
              <Copy size={13} className="mt-0.5 flex-shrink-0 text-flame" />
              <span>
                Small job: every order has a {fmtMoney(cfg.orderMinimum)} minimum.{" "}
                {order.sameCopies > order.quantity
                  ? <>That covers up to <strong className="font-semibold">{order.sameCopies} copies</strong> at no extra cost, or add another part to this order.</>
                  : <>A good time to add another part to this order.</>}
                {order.sameCopies > order.quantity && onQuantity && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={() => onQuantity(order.sameCopies)}
                      className="font-semibold text-flame underline-offset-4 hover:underline"
                    >
                      Make it {order.sameCopies}
                    </button>
                  </>
                )}
              </span>
            </div>
          )}
          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-flame-100/60 px-3 py-2 text-xs leading-relaxed text-ink/75">
            {isFirm ? (
              <>
                <BadgeCheck size={13} className="mt-0.5 flex-shrink-0 text-flame" />
                <span>
                  <strong className="font-semibold">This price is firm.</strong> Your {parts.length === 1 ? "file was" : "files were"} run
                  through the real slicer, supports included. It's the price for printing {parts.length === 1 ? "it as it is" : "them as they are"}, and
                  only changes if the job does.
                </span>
              </>
            ) : working ? (
              <>
                <Loader2 size={13} className="mt-0.5 flex-shrink-0 animate-spin text-flame" />
                <span>
                  <strong className="font-semibold">Working out your firm price.</strong> The slicer is going over your{" "}
                  {parts.length === 1 ? "file" : "files"}, usually in under 30 seconds. If it takes much longer, this estimate stays and I'll confirm the price by email.
                  You can carry on or send this now.
                </span>
              </>
            ) : (
              <>
                <AlertCircle size={13} className="mt-0.5 flex-shrink-0 text-flame" />
                <span>
                  <strong className="font-semibold">This is an estimate, not a quote.</strong> Send this request for your
                  official quote: I'll check the model and confirm a fixed price within one business day.
                </span>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
