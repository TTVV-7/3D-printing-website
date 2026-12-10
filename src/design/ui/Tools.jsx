// The tools: a rail down the left of the view (a bar along the bottom on a
// phone), and the sketch's own tools while a sketch is open.

import { clsx } from "clsx";
import {
  ArrowUpFromLine, Box, Check, Circle, Combine, Cylinder, Globe, Hexagon, Library, MousePointer2, Move3d, PenLine, Radius, Slash, Spline, Square, Cone, Type, Drill,
} from "lucide-react";
import { findFeature } from "../model/doc.js";
import { useEditor, useEditorState } from "./context.js";

function ToolButton({ icon: Icon, label, keyHint, active, onClick, disabled, layout }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={keyHint ? `${label} (${keyHint})` : label}
      className={clsx(
        "group relative flex flex-shrink-0 flex-col items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/60 disabled:opacity-35",
        // "fit": a phone's bar, the buttons sharing its width so none is off the edge.
        layout === "rail" ? "h-11 w-11" : layout === "fit" ? "h-14 min-w-0 flex-1" : "h-14 min-w-[3.6rem] px-1",
        active ? "bg-ink text-white shadow" : "text-ink/75 hover:bg-ink/[0.07] hover:text-ink",
      )}
    >
      <Icon size={layout === "rail" ? 19 : 20} strokeWidth={1.9} />
      {layout !== "rail" && <span className={clsx("mt-0.5 max-w-full truncate text-[10px] font-medium leading-none", layout === "fit" && "tracking-tight")}>{label}</span>}
      {layout === "rail" && (
        <span className="pointer-events-none absolute left-full top-1/2 z-20 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs font-medium text-white opacity-0 shadow transition group-hover:opacity-100">
          {label}{keyHint && <span className="ml-1.5 font-mono text-white/60">{keyHint}</span>}
        </span>
      )}
    </button>
  );
}

// Extrude: whatever's ready to pull (regions picked, a sketch open or
// selected), or a word on how to get there.
export function extrudeNow(editor) {
  const s = editor.get();
  if (s.sketch) return editor.finishSketch();
  if (s.selection?.kind === "regions") return editor.startExtrude(s.selection.sketch, s.selection.keys);
  if (s.selection?.kind === "feature") {
    const f = findFeature(s.doc, s.selection.id);
    if (f?.type === "sketch") return editor.startExtrude(f.id);
  }
  const loose = [...s.doc.features].reverse().find((f) => f.type === "sketch" && !s.doc.features.some((g) => (g.type === "extrude" || g.type === "revolve") && g.sketch === f.id));
  if (loose && s.built?.sketches?.find((k) => k.id === loose.id)?.regions.length) return editor.startExtrude(loose.id);
  editor.toast("Draw a closed shape in a sketch first, then pull it up with Extrude.");
}

// Revolve: the sketch open, picked or last drawn, turned about a line beside it.
export function revolveNow(editor) {
  const s = editor.get();
  if (s.sketch) return editor.startRevolve(s.sketch.id);
  if (s.selection?.kind === "regions") return editor.startRevolve(s.selection.sketch, s.selection.keys);
  if (s.selection?.kind === "feature") {
    const f = findFeature(s.doc, s.selection.id);
    if (f?.type === "sketch") return editor.startRevolve(f.id);
    if (f?.type === "extrude") return editor.startRevolve(f.sketch, f.regions);
  }
  const loose = [...s.doc.features].reverse().find((f) => f.type === "sketch" && !s.doc.features.some((g) => (g.type === "extrude" || g.type === "revolve") && g.sketch === f.id));
  if (loose) return editor.startRevolve(loose.id);
  editor.toast("Sketch a profile and a line beside it, then Revolve turns the profile about the line.");
}

// Text: on the face picked, if one is, else wait for a click.
export function textNow(editor) {
  const s = editor.get();
  editor.beginPlace({ kind: "preset", preset: "text" });
  const sel = s.selection;
  if (sel?.kind === "body" && sel.face?.planar) editor.placeAt({ point: sel.face.centroid, face: sel.face, body: sel.id });
}

// Hole: on the face picked, if one is, else wait for a click.
export function holeNow(editor) {
  const s = editor.get();
  editor.beginPlace({ kind: "preset", preset: "hole" });
  const sel = s.selection;
  if (sel?.kind === "body" && sel.face?.planar) editor.placeAt({ point: sel.face.centroid, face: sel.face, body: sel.id });
}

export function combineNow(editor) {
  const s = editor.get();
  if (s.selection?.kind === "bodies") return;
  editor.toast("Shift-click two parts, then pick Join, Subtract or Overlap in the panel.");
}

export function MainTools({ layout = "rail" }) {
  const editor = useEditor();
  const tool = useEditorState((s) => s.tool);
  const placing = useEditorState((s) => s.placing);
  const library = useEditorState((s) => s.library);
  const extrude = useEditorState((s) => s.extrude);
  const shape = placing?.kind === "shape" ? placing.shape : null;
  const items = [
    { icon: MousePointer2, label: "Select", key: "V", active: tool === "select" && !extrude, onClick: () => editor.setTool("select") },
    { icon: PenLine, label: "Sketch", key: "S", active: tool === "plane", onClick: () => editor.beginSketch() },
    { icon: ArrowUpFromLine, label: "Extrude", key: "E", active: Boolean(extrude), onClick: () => extrudeNow(editor) },
    { icon: Cone, label: "Revolve", onClick: () => revolveNow(editor) },
    { icon: Type, label: "Text", key: "T", active: placing?.preset === "text", onClick: () => textNow(editor) },
    { icon: Drill, label: "Hole", rail: true, active: placing?.preset === "hole", onClick: () => holeNow(editor) },
    { icon: Library, label: "Presets", key: "P", active: library || (placing?.kind === "preset" && !["text", "hole"].includes(placing.preset)), onClick: () => editor.set({ library: !library }) },
    // On a phone the shapes are in Presets, and combining is in a part's panel.
    { icon: Box, label: "Box", key: "B", rail: true, active: shape === "box", onClick: () => editor.beginPlace({ kind: "shape", shape: "box" }) },
    { icon: Cylinder, label: "Cylinder", rail: true, active: shape === "cylinder", onClick: () => editor.beginPlace({ kind: "shape", shape: "cylinder" }) },
    { icon: Globe, label: "Sphere", rail: true, active: shape === "sphere", onClick: () => editor.beginPlace({ kind: "shape", shape: "sphere" }) },
    { icon: Radius, label: "Fillet", active: tool === "fillet", onClick: () => editor.setTool(tool === "fillet" ? "select" : "fillet") },
    { icon: Move3d, label: "Move", key: "M", active: tool === "move", onClick: () => editor.setTool(tool === "move" ? "select" : "move") },
    { icon: Combine, label: "Combine", rail: true, onClick: () => combineNow(editor) },
  ].filter((it) => layout === "rail" || !it.rail);
  return (
    <div className={clsx(layout === "rail" ? "flex flex-col gap-1 rounded-2xl border border-ink/10 bg-white/90 p-1.5 shadow-sm backdrop-blur" : "flex justify-around gap-0.5 overflow-x-auto px-1.5 py-1")} role="toolbar" aria-label="Tools">
      {items.map((it, i) => (
        <div key={it.label} className="contents">
          {layout === "rail" && (i === 3 || i === 6 || i === 10) && <div className="mx-2 my-0.5 h-px bg-ink/10" />}
          <ToolButton icon={it.icon} label={it.label} keyHint={it.key} active={it.active} onClick={it.onClick} layout={layout === "bar" ? "fit" : layout} />
        </div>
      ))}
    </div>
  );
}

export function SketchTools({ layout = "bar" }) {
  const editor = useEditor();
  const tool = useEditorState((s) => s.tool);
  const items = [
    { icon: MousePointer2, label: "Select", key: "V", id: "pointer" },
    { icon: Slash, label: "Line", key: "L", id: "line" },
    { icon: Square, label: "Rectangle", key: "R", id: "rect" },
    { icon: Circle, label: "Circle", key: "C", id: "circle" },
    { icon: Spline, label: "Arc", key: "A", id: "arc" },
    { icon: Hexagon, label: "Polygon", key: "G", id: "polygon" },
  ];
  return (
    <div className={clsx("flex items-center gap-0.5", layout === "bar" ? "rounded-2xl border border-ink/10 bg-white/95 p-1.5 shadow-sm backdrop-blur" : "overflow-x-auto px-1.5 py-1")} role="toolbar" aria-label="Sketch tools">
      {items.map((it) => (
        <ToolButton key={it.id} icon={it.icon} label={it.label} keyHint={it.key} active={tool === it.id} onClick={() => editor.setTool(it.id)} layout={layout === "scroll" ? "fit" : "bar"} />
      ))}
      <div className="mx-1 h-8 w-px flex-shrink-0 bg-ink/10" />
      <button type="button" onClick={() => editor.finishSketch()} className="flex h-14 flex-shrink-0 flex-col items-center justify-center rounded-xl bg-flame px-3 text-white transition hover:bg-flame-600" title="Finish the sketch (Enter)">
        <Check size={20} strokeWidth={2.2} />
        <span className="mt-0.5 text-[10px] font-semibold leading-none">Finish</span>
      </button>
    </div>
  );
}
