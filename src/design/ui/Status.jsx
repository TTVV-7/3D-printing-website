// What the editor says back: the hint for the tool out, the modeller
// starting or rebuilding, the overall size against the build box, a toast
// after something happens, and a notice if the modeller can't run.

import { useMemo } from "react";
import { clsx } from "clsx";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { HINTS, SKETCH_TOOLS, extentOf, liveBodies } from "../state/editor.js";
import { designPrice, priceText } from "../state/price.js";
import { useEditor, useEditorState } from "./context.js";
import { BED } from "../model/doc.js";

const fmt = (v) => `${Math.round(v * 10) / 10}`;

export function useHint() {
  const editor = useEditor();
  const tool = useEditorState((s) => s.tool);
  const sketch = useEditorState((s) => Boolean(s.sketch));
  const extrude = useEditorState((s) => Boolean(s.extrude));
  const placing = useEditorState((s) => s.placing);
  if (extrude) return HINTS.extrude;
  if (placing?.preset === "text") return HINTS.placeText;
  if (placing) return editor.placingNew(placing) ? HINTS.placeNew : HINTS.place;
  if (sketch && (SKETCH_TOOLS.includes(tool) || tool === "pointer")) return HINTS[tool];
  return HINTS[tool] ?? HINTS.select;
}

function Size() {
  const built = useEditorState((s) => s.built);
  const ext = useMemo(() => extentOf(liveBodies(built)), [built]);
  if (!ext) return null;
  return (
    <span className={clsx("flex items-center gap-1.5 font-mono", ext.fits ? "text-ink/60" : "text-flame-600")} title={ext.fits ? `Fits the ${BED.x} mm build box` : `Doesn't fit the ${BED.x} × ${BED.y} × ${BED.z} mm build box as it is`}>
      {ext.fits ? <CheckCircle2 size={13} className="text-emerald-600" /> : <AlertTriangle size={13} />}
      {ext.size.map(fmt).join(" × ")} mm
    </span>
  );
}

// The ballpark price of the parts shown, live as the design changes.
export function usePrice() {
  const built = useEditorState((s) => s.built);
  const hidden = useEditorState((s) => s.hidden);
  const material = useEditorState((s) => s.material);
  return useMemo(() => designPrice(liveBodies(built).filter((b) => !hidden[b.id]), { material }), [built, hidden, material]);
}

function Price() {
  const price = usePrice();
  if (!price) return null;
  return <span className="font-mono text-ink/70" title="A ballpark print price for what's shown, confirmed when I check the design">≈ {priceText(price)}</span>;
}

function Working() {
  const kernel = useEditorState((s) => s.kernel);
  const building = useEditorState((s) => s.building);
  const importing = useEditorState((s) => s.importing);
  if (importing) return <span className="flex items-center gap-1.5 text-ink/55"><Loader2 size={13} className="animate-spin" /> Importing {importing}…</span>;
  if (kernel === "loading") return <span className="flex items-center gap-1.5 text-ink/55"><Loader2 size={13} className="animate-spin" /> Starting the modeller…</span>;
  if (building) return <span className="flex items-center gap-1.5 text-ink/55"><Loader2 size={13} className="animate-spin" /> Updating…</span>;
  return null;
}

// Along the bottom of the view, on a wider screen.
export function StatusBar() {
  const hint = useHint();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-8 items-center gap-4 border-t border-ink/10 bg-white/75 px-3 text-xs backdrop-blur md:flex">
      <span className="min-w-0 flex-1 truncate text-ink/60">{hint}</span>
      <Working />
      <Size />
      <Price />
    </div>
  );
}

// At the top of the view, on a phone: the hint while a tool's out.
export function PhoneHint() {
  const hint = useHint();
  const show = useEditorState((s) => s.tool !== "select" || Boolean(s.extrude) || Boolean(s.placing));
  const kernel = useEditorState((s) => s.kernel);
  if (kernel === "loading") {
    return (
      <p className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] text-ink/70 shadow-sm md:hidden">
        <Loader2 size={12} className="animate-spin" /> Starting the modeller…
      </p>
    );
  }
  if (!show) return null;
  return <p className="pointer-events-none absolute left-3 top-3 z-10 max-w-[calc(100%-8.5rem)] rounded-2xl bg-ink/85 px-3 py-1.5 text-[11px] leading-snug text-white shadow md:hidden">{hint}</p>;
}

export function Toast() {
  const toast = useEditorState((s) => s.toast);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 md:bottom-12">
      {toast && (
        <p key={toast.id} className={clsx("max-w-md rounded-xl px-4 py-2.5 text-sm shadow-lg", toast.level === "error" ? "bg-red-600 text-white" : "bg-ink text-white")}>
          {toast.text}
        </p>
      )}
    </div>
  );
}

// The modeller (WebAssembly in a worker) couldn't start.
export function KernelProblem() {
  const kernel = useEditorState((s) => s.kernel);
  const message = useEditorState((s) => s.kernelMessage);
  if (kernel !== "failed") return null;
  return (
    <div className="absolute inset-x-3 top-3 z-30 mx-auto max-w-lg rounded-xl border border-red-200 bg-white p-4 text-sm shadow-lg md:top-16">
      <p className="flex items-center gap-2 font-semibold text-red-700"><AlertTriangle size={16} /> The 3D modeller couldn't start in this browser</p>
      <p className="mt-1.5 text-ink/65">
        It needs a recent Chrome, Edge, Safari or Firefox. Reloading the page sometimes helps. You can still send your idea from the{" "}
        <a href="/#quote" className="font-medium text-ink underline decoration-flame underline-offset-2">quote form</a>.
      </p>
      {message && <p className="mt-2 font-mono text-[11px] text-ink/40">{message}</p>}
    </div>
  );
}
