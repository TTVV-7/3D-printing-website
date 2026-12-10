// The panel on the right (a sheet from the bottom on a phone): what's
// selected or being made, as numbers to change. It shows one thing at a time:
// the sketch open, the extrude being pulled, a feature, a body, or the design.

import { useMemo } from "react";
import { clsx } from "clsx";
import {
  AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Check, Copy, Crosshair, Eye, EyeOff, FlipVertical2, Move3d, PenLine, Rotate3d, Cone, Trash2, X, Grid2x2, FlipHorizontal2, PackageOpen, Layers, Plus, Route,
} from "lucide-react";
import { PRESETS, presetParams } from "../kernel/presets.js";
import { BASE_PLANES } from "../kernel/frame.js";
import { acrossFlats, lineAngle, lineLength, radiusForFlats, sketchRegions, withAngle, withLength, withSize, ENTITY_NAMES } from "../kernel/sketch.js";
import { colourAllowed, coloursUsed, dependents, findFeature, madeBodies, MAX_COLOURS, paintAllowed, sketchUsed } from "../model/doc.js";
import { PAINT_DEPTH } from "../kernel/paint.js";
import { CONSTRAINT_NAMES, analyse, constraintsFor, dimensionText, isDimension, parseRef } from "../kernel/constraints.js";
import { extentOf, liveBodies } from "../state/editor.js";
import { Button, LiveTextField, NumberField, Section, Segmented, SelectField, Swatches, TextField, Toggle } from "./fields.jsx";
import { FontField } from "./FontPicker.jsx";
import { featureIcon } from "./icons.js";
import { axisChoices } from "../kernel/revolve.js";
import { useEditor, useEditorState } from "./context.js";
import { usePrice } from "./Status.jsx";
import { MATERIALS, priceText } from "../state/price.js";

const fmt = (v, d = 1) => (Number.isFinite(v) ? `${Math.round(v * 10 ** d) / 10 ** d}` : "–");
const sizeText = (bbox) => bbox.max.map((v, i) => fmt(v - bbox.min[i])).join(" × ") + " mm";

function useBodies() {
  const built = useEditorState((s) => s.built);
  return useMemo(() => liveBodies(built), [built]);
}

function Issues({ id }) {
  const built = useEditorState((s) => s.built);
  const list = (built?.issues ?? []).filter((i) => i.feature === id);
  if (!list.length) return null;
  return (
    <div className="space-y-1.5">
      {list.map((i, k) => (
        <p key={k} className={clsx("flex gap-2 rounded-lg px-2.5 py-2 text-xs", i.level === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800")}>
          <AlertTriangle size={14} className="mt-px flex-shrink-0" />
          {i.message}
        </p>
      ))}
    </div>
  );
}

function FeatureHeader({ f, children }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const confirm = useEditorState((s) => s.confirm);
  const Icon = featureIcon(f);
  const deps = confirm?.kind === "delete-feature" && confirm.id === f.id ? dependents(doc, f.id) : null;
  return (
    <Section>
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg bg-ink/[0.06] text-ink/70"><Icon size={16} /></span>
        <div className="min-w-0 flex-1">
          <TextField value={f.name} onChange={(name) => editor.renameFeature(f.id, name)} />
        </div>
        <Button kind="ghost" small title="Delete this step" onClick={() => editor.deleteSelection()}>
          <Trash2 size={15} />
        </Button>
      </div>
      {f.type === "preset" && PRESETS[f.preset] && <p className="text-xs leading-relaxed text-ink/55">{PRESETS[f.preset].blurb}</p>}
      {deps && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <p>{deps.length === 1 ? "One step uses this" : `${deps.length} steps use this`}: {deps.map((d) => d.name).join(", ")}. Deleting it breaks {deps.length === 1 ? "it" : "them"}.</p>
          <div className="flex flex-wrap gap-1.5">
            <Button kind="danger" small onClick={() => editor.deleteFeature(f.id, { withDependents: true })}>Delete {deps.length === 1 ? "both" : "them all"}</Button>
            <Button small onClick={() => editor.deleteFeature(f.id)}>Only this</Button>
            <Button kind="ghost" small onClick={() => editor.set({ confirm: null })}>Keep it</Button>
          </div>
        </div>
      )}
      <Issues id={f.id} />
      {children}
    </Section>
  );
}

// Where a feature sits: its point on the bed, X Y Z (the one across its face
// left out, as it stays on the face).
function Position({ f }) {
  const editor = useEditor();
  const at = f.at ?? {};
  const base = at.base ? BASE_PLANES[at.base] : null;
  const o = at.o ?? base?.o ?? [0, 0, 0];
  const n = at.n ?? base?.n ?? [0, 0, 1];
  const axes = ["X", "Y", "Z"].map((name, i) => ({ name, i })).filter(({ i }) => !(at.ref && Math.abs(n[i]) > 0.999));
  return (
    <div className={clsx("grid gap-2", axes.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {axes.map(({ name, i }) => (
        <NumberField key={name} label={name} value={o[i]} step={1} compact onChange={(v) => {
          const next = o.slice();
          next[i] = v;
          editor.changeFeature(f.id, { at: { ...at, o: next } }, "at");
        }} />
      ))}
    </div>
  );
}

function BodyPicker({ label, value, onChange, exclude = [] }) {
  const bodies = useBodies();
  const doc = useEditorState((s) => s.doc);
  const options = bodies.filter((b) => !exclude.includes(b.id)).map((b) => [b.id, doc.bodies[b.id]?.name ?? b.id]);
  if (!options.length) return <p className="text-xs text-ink/50">There's no other part to use.</p>;
  return <SelectField label={label} value={value ?? options[0][0]} options={options} onChange={onChange} />;
}

// --- sketches ----------------------------------------------------------------------

function EntityFields({ sketchId, e }) {
  const editor = useEditor();
  const change = (next) => editor.changeEntity(next);
  const pos = (label, p, key) => (
    <div className="grid grid-cols-2 gap-2">
      <NumberField label={`${label} X`} value={p[0]} compact onChange={(v) => change({ ...e, [key]: [v, p[1]] })} />
      <NumberField label={`${label} Y`} value={p[1]} compact onChange={(v) => change({ ...e, [key]: [p[0], v] })} />
    </div>
  );
  if (e.kind === "line") {
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Length" value={lineLength(e)} min={0.01} onChange={(v) => change(withLength(e, v))} />
          <NumberField label="Angle" unit="°" value={lineAngle(e)} step={5} onChange={(v) => change(withAngle(e, v))} />
        </div>
        {pos("Start", e.a, "a")}
      </>
    );
  }
  if (e.kind === "rect") {
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Width" value={Math.abs(e.b[0] - e.a[0])} min={0.01} onChange={(v) => change(withSize(e, v, Math.abs(e.b[1] - e.a[1])))} />
          <NumberField label="Height" value={Math.abs(e.b[1] - e.a[1])} min={0.01} onChange={(v) => change(withSize(e, Math.abs(e.b[0] - e.a[0]), v))} />
        </div>
        {pos("Corner", e.a, "a")}
      </>
    );
  }
  if (e.kind === "circle") {
    return (
      <>
        <NumberField label="Diameter" value={e.r * 2} min={0.02} onChange={(v) => change({ ...e, r: v / 2 })} />
        {pos("Centre", e.c, "c")}
      </>
    );
  }
  if (e.kind === "polygon") {
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Sides" unit="" value={e.sides} min={3} max={64} step={1} digits={0} onChange={(v) => change({ ...e, sides: Math.round(v), r: radiusForFlats(acrossFlats(e), Math.round(v)) })} />
          <NumberField label="Across flats" value={acrossFlats(e)} min={0.02} onChange={(v) => change({ ...e, r: radiusForFlats(v, e.sides) })} />
        </div>
        <NumberField label="Turn" unit="°" value={e.rot ?? 0} step={5} onChange={(v) => change({ ...e, rot: v })} />
        {pos("Centre", e.c, "c")}
      </>
    );
  }
  if (e.kind === "arc") {
    return (
      <>
        {pos("Start", e.a, "a")}
        {pos("End", e.b, "b")}
        {pos("Through", e.m, "m")}
      </>
    );
  }
  return null;
}

// How much of the sketch its constraints hold: Shapr3D's blue (free) and black (held).
function Freedom({ f }) {
  const { dof } = useMemo(() => analyse(f.entities ?? [], f.constraints ?? []), [f.entities, f.constraints]);
  if (!f.entities.length) return null;
  return (
    <p className={clsx("flex items-center gap-1.5 text-xs font-medium", dof ? "text-[#2f6fb0]" : "text-ink")}>
      <span className={clsx("h-2 w-2 rounded-full", dof ? "bg-[#2f6fb0]" : "bg-ink")} />
      {dof ? `${dof} way${dof === 1 ? "" : "s"} it can still move (blue). Add constraints and dimensions to hold it.` : "Fully defined: every curve is held."}
    </p>
  );
}

const pickedName = (ref, f) => {
  if (ref === "o") return "the origin";
  const { id, part } = parseRef(ref);
  const i = f.entities.findIndex((e) => e.id === id);
  const e = f.entities[i];
  if (!e) return "?";
  const name = `${ENTITY_NAMES[e.kind]} ${i + 1}`;
  if (!part) return name;
  if (part === "a") return `start of ${name}`;
  if (part === "b") return `end of ${name}`;
  if (part === "c") return `centre of ${name}`;
  if (part[0] === "k") return `corner ${Number(part.slice(1)) + 1} of ${name}`;
  if (part[0] === "s") return `side ${Number(part.slice(1)) + 1} of ${name}`;
  return name;
};

// The constraints that fit what's picked, a button each.
function ConstrainButtons({ f, refs }) {
  const editor = useEditor();
  const offers = useMemo(() => constraintsFor(refs, f.entities), [refs, f.entities]);
  return (
    <Section title="Constrain">
      <p className="text-xs text-ink/55">Picked: {refs.map((r) => pickedName(r, f)).join(", ")}.{refs.length === 1 && " Shift-click (on a phone, tap) another to relate the two."}</p>
      {offers.length ? (
        <div className="flex flex-wrap gap-1.5">
          {offers.map((c, i) => (
            <Button key={`${c.type}-${i}`} kind="plain" small onClick={() => editor.addConstraint(c)}>
              {isDimension(c) ? `${CONSTRAINT_NAMES[c.type]} ${dimensionText(c)}` : CONSTRAINT_NAMES[c.type]}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink/50">Nothing to constrain between those: try two points, two lines, a point and a line, or circles.</p>
      )}
    </Section>
  );
}

// The constraints on a curve, each to pick or take off.
function ConstraintList({ f, entity }) {
  const editor = useEditor();
  const list = (f.constraints ?? []).filter((c) => c.refs.some((r) => parseRef(r).id === entity));
  if (!list.length) return null;
  return (
    <div>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45">Constraints</p>
      <ul className="space-y-1">
        {list.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-ink/[0.04] px-2 py-1 text-xs">
            <button type="button" className="flex-1 text-left" onClick={() => editor.select({ kind: "constraint", sketch: f.id, id: c.id })}>
              {CONSTRAINT_NAMES[c.type]}{isDimension(c) ? ` ${dimensionText(c)}` : ""}
            </button>
            <button type="button" aria-label="Remove the constraint" className="rounded p-1 text-ink/45 hover:bg-ink/10 hover:text-ink" onClick={() => editor.removeConstraint(c.id)}>
              <X size={13} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// A constraint picked: a dimension's value to change, or a constraint to remove.
function ConstraintPanel({ f, sel }) {
  const editor = useEditor();
  const c = f.constraints?.find((k) => k.id === sel.id);
  if (!c) return null;
  const dim = isDimension(c);
  return (
    <Section title={CONSTRAINT_NAMES[c.type]} aside={<Button kind="ghost" small title="Remove (Del)" onClick={() => editor.removeConstraint(c.id)}><Trash2 size={15} /></Button>}>
      {dim ? (
        <NumberField
          key={c.id}
          label={c.type === "radius" ? (c.diameter ? "Diameter" : "Radius") : c.type === "angle" ? "Angle" : "Distance"}
          unit={c.type === "angle" ? "°" : "mm"}
          value={c.value}
          min={c.type === "angle" ? 0 : 0.01}
          max={c.type === "angle" ? 180 : Infinity}
          autoFocus={Boolean(sel.fresh)}
          onChange={(v) => editor.setConstraintValue(c.id, v)}
        />
      ) : (
        <p className="text-xs text-ink/55">Holds {c.refs.map((r) => pickedName(r, f)).join(" and ")}. Remove it to let them go.</p>
      )}
    </Section>
  );
}

function SketchPanel() {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const session = useEditorState((s) => s.sketch);
  const selection = useEditorState((s) => s.selection);
  const grid = useEditorState((s) => s.grid);
  const sides = useEditorState((s) => s.polygonSides);
  const tool = useEditorState((s) => s.tool);
  const f = findFeature(doc, session.id);
  const regions = useMemo(() => (f ? sketchRegions(f.entities ?? []) : null), [f]);
  if (!f) return null;
  const picked = selection?.kind === "entities" ? f.entities.filter((e) => selection.ids.includes(e.id)) : [];
  const refs = selection?.kind === "entities" ? selection.refs ?? selection.ids : [];
  const plane = f.at?.base ? BASE_PLANES[f.at.base].name : "a face";
  return (
    <>
      <Section title="Sketch" aside={<Button kind="primary" small onClick={() => editor.finishSketch()}><Check size={14} /> Finish</Button>}>
        <p className="text-xs text-ink/55">
          On {plane}. {f.entities.length ? `${f.entities.length} curve${f.entities.length === 1 ? "" : "s"}, ${regions.regions.length} closed region${regions.regions.length === 1 ? "" : "s"}.` : "Nothing drawn yet."}
          {regions.regions.length > 0 && " Finish to pull the regions up into a solid."}
        </p>
        <Freedom f={f} />
        <PlaneFields f={f} />
        <div className="grid grid-cols-2 gap-2">
          <SelectField label="Snap to grid" value={String(grid)} options={[["0", "Off"], ["0.1", "0.1 mm"], ["0.5", "0.5 mm"], ["1", "1 mm"], ["2", "2 mm"], ["5", "5 mm"], ["10", "10 mm"]]} onChange={(v) => editor.set({ grid: Number(v) })} />
          {tool === "polygon" && <NumberField label="Sides" unit="" digits={0} value={sides} min={3} max={64} onChange={(v) => editor.set({ polygonSides: Math.round(v) })} />}
        </div>
      </Section>
      {refs.length > 0 && <ConstrainButtons f={f} refs={refs} />}
      {picked.length === 1 && (
        <Section title={ENTITY_NAMES[picked[0].kind]} aside={<Button kind="ghost" small title="Delete (Del)" onClick={() => editor.deleteEntities([picked[0].id])}><Trash2 size={15} /></Button>}>
          <EntityFields sketchId={f.id} e={picked[0]} />
          <ConstraintList f={f} entity={picked[0].id} />
        </Section>
      )}
      {picked.length > 1 && (
        <Section title={`${picked.length} curves`}>
          <Button kind="danger" small onClick={() => editor.deleteEntities(picked.map((e) => e.id))}><Trash2 size={14} /> Delete them</Button>
        </Section>
      )}
      {selection?.kind === "constraint" && <ConstraintPanel f={f} sel={selection} />}
      {!picked.length && !refs.length && selection?.kind !== "constraint" && tool === "pointer" && f.entities.length > 0 && (
        <Section>
          <p className="text-xs text-ink/50">Drag a point or a curve to change it. Click one to size it; shift-click two (on a phone, tap two) to join them, line them up or dimension the space between.</p>
        </Section>
      )}
    </>
  );
}

function PlaneFields({ f }) {
  const editor = useEditor();
  return (
    <div className="grid grid-cols-2 gap-2">
      <NumberField label="Offset" value={f.at?.offset ?? 0} step={1} onChange={(v) => editor.setSketchPlane(f.id, { offset: v })} />
      <NumberField label="Tilt" unit="°" value={f.at?.tilt ?? 0} step={15} min={-89} max={89} onChange={(v) => editor.setSketchPlane(f.id, { tilt: v })} />
    </div>
  );
}

function SketchFeaturePanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const used = sketchUsed(doc, f.id);
  return (
    <FeatureHeader f={f}>
      <p className="text-xs text-ink/55">{f.entities?.length ?? 0} curves on {f.at?.base ? BASE_PLANES[f.at.base].name : "a face"}{f.at?.offset ? `, ${f.at.offset} mm off it` : ""}{f.at?.tilt ? `, tilted ${f.at.tilt}°` : ""}.</p>
      <PlaneFields f={f} />
      <div className="flex flex-wrap gap-1.5">
        <Button small onClick={() => editor.editSketch(f.id)}><PenLine size={14} /> Edit sketch</Button>
        {!used && <Button small kind="primary" onClick={() => editor.startExtrude(f.id)}><ArrowUpFromLine size={14} /> Extrude</Button>}
        {!used && <Button small onClick={() => editor.startRevolve(f.id)}><Cone size={14} /> Revolve</Button>}
        {!used && <Button small title="Blend this profile into another sketch's" onClick={() => editor.startLoft(f.id)}><Layers size={14} /> Loft</Button>}
        {!used && <Button small title="Carry this profile along another sketch's lines" onClick={() => editor.startSweep(f.id)}><Route size={14} /> Sweep</Button>}
      </div>
    </FeatureHeader>
  );
}

// --- extrude -----------------------------------------------------------------------

function ExtrudePanel({ f, live }) {
  const editor = useEditor();
  const built = useEditorState((s) => s.built);
  const sk = built?.sketches?.find((k) => k.id === f.sketch);
  const total = sk?.regions.length ?? 0;
  const used = f.regions?.length ? f.regions.filter((k) => sk?.regions.some((r) => r.key === k)).length : (sk?.regions.filter((r) => r.solid).length ?? 0);
  const bodies = useBodies();
  const mode = f.mode ?? "new";
  return (
    <FeatureHeader f={f}>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <NumberField label="Distance" value={f.distance} step={1} onChange={(v) => editor.setExtrude({ distance: v || 0.5 })} autoFocus={live} />
        </div>
        <Button title="Flip the direction" onClick={() => editor.setExtrude({ distance: -(f.distance || 0) })}><FlipVertical2 size={15} /></Button>
      </div>
      <Segmented
        label="Makes"
        value={mode}
        onChange={(m) => editor.setExtrude({ mode: m }, { explicitMode: true })}
        options={[["new", "New part"], ["join", "Join", !bodies.length], ["cut", "Cut", !bodies.length], ["intersect", "Keep overlap", !bodies.length]]}
      />
      {mode !== "new" && <BodyPicker label={mode === "cut" ? "Cut from" : mode === "join" ? "Join to" : "Overlap with"} value={f.target} onChange={(target) => editor.setExtrude({ target })} />}
      <div className="space-y-1">
        <Toggle label="Both ways from the sketch" checked={Boolean(f.symmetric)} onChange={(v) => editor.setExtrude({ symmetric: v })} />
        {mode === "cut" && <Toggle label="Through everything" checked={Boolean(f.through)} onChange={(v) => editor.setExtrude({ through: v })} />}
      </div>
      {total > 1 && <p className="text-xs text-ink/55">{used} of {total} regions. {live ? "Click a region to add it or leave it out." : ""}</p>}
      {live && (
        <div className="flex gap-1.5 pt-1">
          <Button kind="primary" className="flex-1" onClick={() => editor.finishExtrude()}><Check size={15} /> Done</Button>
          <Button onClick={() => editor.cancelExtrude()}><X size={15} /> Cancel</Button>
        </div>
      )}
    </FeatureHeader>
  );
}

// --- revolve ------------------------------------------------------------------------

function RevolvePanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const sketch = findFeature(doc, f.sketch);
  const axes = axisChoices(sketch?.entities ?? []);
  const mode = f.mode ?? "new";
  const set = (patch) => editor.setRevolve(f.id, patch);
  const others = bodies.filter((b) => b.id !== f.body);
  return (
    <FeatureHeader f={f}>
      <SelectField label="Turn about" value={f.axis} options={axes.map((a) => [a.key, a.name])} onChange={(axis) => set({ axis })} />
      <div className="space-y-1.5">
        <NumberField label="Angle" value={f.angle ?? 360} unit="°" min={1} max={360} step={15} onChange={(v) => set({ angle: Math.max(1, Math.min(360, v || 360)) })} />
        <div className="flex flex-wrap gap-1">
          {[90, 180, 270, 360].map((a) => (
            <button key={a} type="button" onClick={() => set({ angle: a })} className={clsx("rounded-md px-2 py-0.5 font-mono text-[11px] ring-1 transition", (f.angle ?? 360) === a ? "bg-ink text-white ring-ink" : "ring-ink/15 hover:ring-ink/40")}>
              {a}°
            </button>
          ))}
        </div>
      </div>
      <Segmented
        label="Makes"
        value={mode}
        onChange={(m) => set({ mode: m })}
        options={[["new", "New part"], ["join", "Join", !others.length], ["cut", "Cut", !others.length], ["intersect", "Keep overlap", !others.length]]}
      />
      {mode !== "new" && <BodyPicker label={mode === "cut" ? "Cut from" : mode === "join" ? "Join to" : "Overlap with"} value={f.target} exclude={f.body ? [f.body] : []} onChange={(target) => set({ target })} />}
      <p className="text-xs text-ink/55">The sketch's shapes turn about the line, as on a lathe. A shape that crosses the line is cut off at it.</p>
    </FeatureHeader>
  );
}

// --- loft -------------------------------------------------------------------------

function LoftPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const mode = f.mode ?? "new";
  const sections = f.sections ?? [];
  const set = (patch) => editor.setLoft(f.id, patch);
  const sketches = doc.features.filter((g) => g.type === "sketch" && sketchRegions(g.entities ?? []).regions.length > 0);
  const options = sketches.map((g) => [g.id, g.name]);
  const spare = sketches.find((g) => !sections.some((x) => x.sketch === g.id));
  const others = bodies.filter((b) => b.id !== f.body);
  return (
    <FeatureHeader f={f}>
      <div className="space-y-1.5">
        {sections.map((sec, i) => (
          <div key={i} className="flex items-end gap-1.5">
            <div className="flex-1">
              <SelectField label={i === 0 ? "From" : i === sections.length - 1 ? "To" : "Through"} value={sec.sketch} options={options} onChange={(sketch) => set({ sections: sections.map((x, k) => (k === i ? { sketch } : x)) })} />
            </div>
            {sections.length > 2 && <Button title="Leave this profile out" onClick={() => set({ sections: sections.filter((_, k) => k !== i) })}><X size={15} /></Button>}
          </div>
        ))}
        {spare && <Button small onClick={() => set({ sections: [...sections, { sketch: spare.id }] })}><Plus size={14} /> Another profile</Button>}
      </div>
      <Segmented
        label="Makes"
        value={mode}
        onChange={(m) => set({ mode: m })}
        options={[["new", "New part"], ["join", "Join", !others.length], ["cut", "Cut", !others.length], ["intersect", "Keep overlap", !others.length]]}
      />
      {mode !== "new" && <BodyPicker label={mode === "cut" ? "Cut from" : mode === "join" ? "Join to" : "Overlap with"} value={f.target} exclude={f.body ? [f.body] : []} onChange={(target) => set({ target })} />}
      <p className="text-xs text-ink/55">Blends each sketch's largest closed shape into the next. Give a sketch an offset to set the profiles apart.</p>
    </FeatureHeader>
  );
}

function SweepPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const mode = f.mode ?? "new";
  const set = (patch) => editor.setLoft(f.id, patch);
  const sketches = doc.features.filter((g) => g.type === "sketch");
  const closed = sketches.filter((g) => sketchRegions(g.entities ?? []).regions.length > 0);
  const others = bodies.filter((b) => b.id !== f.body);
  return (
    <FeatureHeader f={f}>
      <SelectField label="Profile" value={f.sketch} options={closed.map((g) => [g.id, g.name])} onChange={(sketch) => set({ sketch })} />
      <SelectField label="Along" value={f.path} options={sketches.filter((g) => g.id !== f.sketch).map((g) => [g.id, g.name])} onChange={(path) => set({ path })} />
      <Segmented
        label="Makes"
        value={mode}
        onChange={(m) => set({ mode: m })}
        options={[["new", "New part"], ["join", "Join", !others.length], ["cut", "Cut", !others.length], ["intersect", "Keep overlap", !others.length]]}
      />
      {mode !== "new" && <BodyPicker label={mode === "cut" ? "Cut from" : mode === "join" ? "Join to" : "Overlap with"} value={f.target} exclude={f.body ? [f.body] : []} onChange={(target) => set({ target })} />}
      <p className="text-xs text-ink/55">The profile's largest closed shape follows the path's lines and arcs, joined end to end (or one closed curve, for a ring). Start the path where the profile sits.</p>
    </FeatureHeader>
  );
}

// --- shell ------------------------------------------------------------------------

// What to call an open face in the list: which way it faces.
function faceLabel(face) {
  if (!face) return "A face";
  const [x, y, z] = face.n;
  if (z > 0.9) return "Top face";
  if (z < -0.9) return "Bottom face";
  if (Math.abs(z) < 0.1) return Math.abs(x) > Math.abs(y) ? (x > 0 ? "Right face" : "Left face") : y > 0 ? "Back face" : "Front face";
  return face.planar ? "Sloped face" : "Curved face";
}

function ShellPanel({ f }) {
  const editor = useEditor();
  const bodies = useBodies();
  const doc = useEditorState((s) => s.doc);
  const b = bodies.find((x) => x.id === f.target);
  const open = f.open ?? [];
  const faceOf = (r) => b?.faces?.find((x) => x.feature === r.feature && x.key === r.key);
  return (
    <FeatureHeader f={f}>
      <NumberField label="Walls" value={f.thickness ?? 2} step={0.2} min={0.2} onChange={(v) => editor.setShell(f.id, { thickness: Math.max(0.2, v || 2) })} />
      <div className="space-y-1">
        <p className="text-xs font-medium text-ink/70">Open faces</p>
        {open.length ? (
          <ul className="space-y-1">
            {open.map((r) => (
              <li key={`${r.feature}:${r.key}`} className="flex items-center justify-between rounded-md bg-ink/[0.04] px-2 py-1 text-xs">
                <span>{faceLabel(faceOf(r))} <span className="text-ink/45">of {findFeature(doc, r.feature)?.name ?? "a feature"}</span></span>
                <button type="button" title="Close this face" className="rounded p-0.5 text-ink/50 hover:bg-ink/10 hover:text-ink" onClick={() => editor.toggleShellFace(f.id, r)}><X size={13} /></button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink/55">None: the part is hollow inside, closed all round.</p>
        )}
      </div>
      <p className="text-xs text-ink/55">Click a face of {doc.bodies[f.target]?.name ?? "the part"} to open it, or click its rim to close it again.</p>
    </FeatureHeader>
  );
}

// --- patterns and mirrors ------------------------------------------------------------------

function PatternPanel({ f }) {
  const editor = useEditor();
  const set = (patch) => editor.setPattern(f.id, patch);
  const kind = f.kind ?? "linear";
  const centre = f.centre ?? [0, 0, 0];
  return (
    <FeatureHeader f={f}>
      <Segmented label="Copies" value={kind} onChange={(k) => set({ kind: k })} options={[["linear", "In a row"], ["circular", "Round an axis"], ["mirror", "Mirror"]]} />
      <Segmented
        label={kind === "mirror" ? "Across the plane square to" : kind === "circular" ? "Round the axis" : "Along"}
        value={f.axis ?? "x"}
        onChange={(axis) => set({ axis })}
        options={[["x", "X"], ["y", "Y"], ["z", "Z"]]}
      />
      {kind !== "mirror" && <NumberField label="How many, with the first" value={f.count ?? 3} unit="" min={2} max={100} step={1} digits={0} onChange={(v) => set({ count: Math.max(2, Math.min(100, Math.round(v) || 2)) })} />}
      {kind === "linear" && <NumberField label="Spacing" value={f.spacing ?? 10} step={1} onChange={(v) => set({ spacing: v || 0 })} />}
      {kind === "circular" && (
        <>
          <NumberField label="Over" value={f.angle ?? 360} unit="°" min={-360} max={360} step={15} onChange={(v) => set({ angle: v || 360 })} />
          <div className="grid grid-cols-3 gap-1.5">
            {["X", "Y", "Z"].map((a, i) => (
              <NumberField key={a} label={`Centre ${a}`} value={centre[i]} compact onChange={(v) => set({ centre: centre.map((c, j) => (j === i ? v || 0 : c)) })} />
            ))}
          </div>
        </>
      )}
      {kind === "mirror" && <NumberField label={`Plane at ${String(f.axis ?? "x").toUpperCase()} =`} value={f.at ?? 0} step={1} onChange={(v) => set({ at: v || 0 })} />}
      <p className="text-xs text-ink/55">{kind === "mirror" ? "The mirror image is joined to the part. Put the plane on a face to make it symmetric." : "The copies are joined into the part. Copies that overlap or touch become one piece."}</p>
    </FeatureHeader>
  );
}

// --- presets and shapes ----------------------------------------------------------------

function PresetPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const def = PRESETS[f.preset];
  if (!def) return <FeatureHeader f={f} />;
  const p = presetParams(f.preset, f.params);
  // On a part's face, or standing on the bed: text can only be raised,
  // engraved or inlaid on a face.
  const at = { onFace: Boolean(f.at?.ref) };
  const hint = def.hint?.(p);
  const set = (key) => (v) => editor.changeParams(f.id, { [key]: v });
  return (
    <FeatureHeader f={f}>
      <div className="space-y-2.5">
        {def.params.filter((q) => !q.when || q.when(p, at)).map((q) => {
          const label = typeof q.label === "function" ? q.label(p) : q.label;
          if (q.type === "text") return <LiveTextField key={q.key} label={label} value={p[q.key]} maxLength={q.maxLength} lines={q.lines ?? 1} onChange={set(q.key)} />;
          if (q.type === "font") return <FontField key={q.key} label={label} value={p[q.key]} keyring={q.keyring} onChange={set(q.key)} />;
          if (q.type === "bool") return <Toggle key={q.key} label={label} hint={q.hint} checked={Boolean(p[q.key])} onChange={set(q.key)} />;
          if (q.type === "segmented") return <Segmented key={q.key} label={label} value={p[q.key]} options={q.options} onChange={set(q.key)} />;
          if (q.type === "select") return <SelectField key={q.key} label={label} value={p[q.key]} options={q.options} onChange={set(q.key)} />;
          const placeholder = q.type === "fit" ? `${doc.clearance} (the design's)` : typeof q.placeholder === "function" ? q.placeholder(p, doc.clearance) : undefined;
          return (
            <div key={q.key} className="space-y-1.5">
              <NumberField
                label={label}
                value={p[q.key]}
                unit={q.unit ?? "mm"}
                min={q.min}
                max={q.max}
                step={q.step}
                clearable={q.type === "fit" || placeholder !== undefined}
                placeholder={placeholder}
                onChange={set(q.key)}
              />
              {q.chips && (
                <div className="flex flex-wrap gap-1">
                  {q.chips.map((c) => (
                    <button key={c} type="button" onClick={() => set(q.key)(c)} className={clsx("rounded-full border px-2 py-0.5 font-mono text-[11px]", p[q.key] === c ? "border-flame bg-flame/10 text-ink" : "border-ink/15 text-ink/60 hover:border-ink/30")}>{c}</button>
                  ))}
                </div>
              )}
              {q.hint && <p className="text-[11px] leading-snug text-ink/45">{q.hint}</p>}
            </div>
          );
        })}
      </div>
      {def.onBed && !at.onFace && <p className="text-xs text-ink/55">Letters of their own, standing on the bed. To raise, engrave or inlay text, put it on a flat face of a part.</p>}
      {hint && <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900">{hint}</p>}
      <p className="text-xs text-ink/55">{def.describe(p, doc.clearance)}.</p>
      <MadeColours f={f} />
      <Position f={f} />
    </FeatureHeader>
  );
}

// The colours of the bodies a preset makes (a keyring and its letters, an
// inlay), right where its words are changed.
function MadeColours({ f }) {
  const doc = useEditorState((s) => s.doc);
  const ids = madeBodies(f).filter((id) => doc.bodies[id]);
  if (!ids.length) return null;
  return (
    <div className="space-y-2.5 border-t border-ink/10 pt-3">
      {ids.map((id, i) => (
        <div key={id} className="space-y-1.5">
          <p className="text-xs font-medium text-ink/60">{ids.length > 1 || id !== f.body ? `${doc.bodies[id].name} colour` : "Colour"}</p>
          <ColourPicker id={id} quiet={i < ids.length - 1} />
        </div>
      ))}
    </div>
  );
}

// An imported part: its scale (inches to millimetres), and what it is.
function MeshPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const asset = doc.assets?.[f.asset];
  const b = bodies.find((x) => x.id === f.body);
  const scale = Number(f.scale) > 0 ? Number(f.scale) : 1;
  return (
    <FeatureHeader f={f}>
      <p className="text-xs text-ink/60">Imported from {asset?.name ?? "a file"}{asset ? `, ${asset.tris.toLocaleString()} triangles` : ""}. Sketch on its flat faces, round its edges, cut into it or join to it like any part.</p>
      {b && <p className="font-mono text-xs text-ink/60">{sizeText(b.bbox)}</p>}
      <NumberField label="Scale" unit="×" value={scale} min={0.01} max={1000} step={0.1} onChange={(v) => editor.changeFeature(f.id, { scale: v })} />
      <div className="flex flex-wrap gap-1.5">
        <Button small onClick={() => editor.changeFeature(f.id, { scale: 25.4 })}>It's in inches</Button>
        <Button small onClick={() => editor.changeFeature(f.id, { scale: 1 })}>Original size</Button>
      </div>
    </FeatureHeader>
  );
}

function ShapePanel({ f }) {
  const editor = useEditor();
  const set = (patch) => editor.changeFeature(f.id, patch);
  return (
    <FeatureHeader f={f}>
      {f.type === "box" && (
        <div className="grid grid-cols-3 gap-2">
          {["Width", "Depth", "Height"].map((label, i) => (
            <NumberField key={label} label={label} value={f.size[i]} min={0.1} compact onChange={(v) => set({ size: f.size.map((x, k) => (k === i ? v : x)) })} />
          ))}
        </div>
      )}
      {f.type === "cylinder" && (
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Diameter" value={f.diameter} min={0.1} onChange={(v) => set({ diameter: v })} />
          <NumberField label="Height" value={f.height} min={0.1} onChange={(v) => set({ height: v })} />
        </div>
      )}
      {f.type === "sphere" && <NumberField label="Diameter" value={f.diameter} min={0.1} onChange={(v) => set({ diameter: v })} />}
      <Position f={f} />
    </FeatureHeader>
  );
}

function TransformPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const set = (key, i) => (v) => editor.changeFeature(f.id, { [key]: (f[key] ?? [0, 0, 0]).map((x, k) => (k === i ? v : x)) }, key);
  return (
    <FeatureHeader f={f}>
      <p className="text-xs text-ink/55">{f.copy ? `A copy of ${doc.bodies[f.body]?.name ?? "a part"}.` : `Moves ${doc.bodies[f.body]?.name ?? "a part"}.`}</p>
      <div className="grid grid-cols-3 gap-2">
        {["X", "Y", "Z"].map((a, i) => <NumberField key={a} label={`Move ${a}`} value={f.move?.[i] ?? 0} compact onChange={set("move", i)} />)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["X", "Y", "Z"].map((a, i) => <NumberField key={a} label={`Turn ${a}`} unit="°" step={15} value={f.rotate?.[i] ?? 0} compact onChange={set("rotate", i)} />)}
      </div>
    </FeatureHeader>
  );
}

function BooleanPanel({ f }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const others = Object.keys(doc.bodies).filter((id) => id !== f.target);
  return (
    <FeatureHeader f={f}>
      <Segmented value={f.op} onChange={(op) => editor.changeFeature(f.id, { op })} options={[["join", "Join"], ["subtract", "Subtract"], ["intersect", "Keep overlap"]]} />
      <BodyPicker label="Into" value={f.target} onChange={(target) => editor.changeFeature(f.id, { target, tools: f.tools.filter((t) => t !== target) })} />
      <div className="space-y-1">
        <p className="text-xs font-medium text-ink/60">{f.op === "subtract" ? "Taking away" : "With"}</p>
        {others.map((id) => (
          <label key={id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-flame" checked={f.tools.includes(id)} onChange={(e) => editor.changeFeature(f.id, { tools: e.target.checked ? [...f.tools, id] : f.tools.filter((t) => t !== id) })} />
            {doc.bodies[id]?.name ?? id}
            {!bodies.some((b) => b.id === id) && <span className="text-xs text-ink/40">(gone here)</span>}
          </label>
        ))}
      </div>
      <Toggle label="Keep the parts used" checked={Boolean(f.keep)} onChange={(keep) => editor.changeFeature(f.id, { keep })} />
    </FeatureHeader>
  );
}

function RemovePanel({ f }) {
  const doc = useEditorState((s) => s.doc);
  return (
    <FeatureHeader f={f}>
      <p className="text-xs text-ink/55">Takes {doc.bodies[f.body]?.name ?? "a part"} away from here on. Delete this step to bring it back.</p>
    </FeatureHeader>
  );
}

// A fillet or chamfer: its kind, its size, and how many edges it rounds.
function EdgeStyleFields({ style, size, onChange }) {
  return (
    <>
      <Segmented value={style} onChange={(v) => onChange({ style: v })} options={[["fillet", "Fillet"], ["chamfer", "Chamfer"]]} />
      <NumberField label={style === "fillet" ? "Radius" : "Distance"} value={size} min={0.1} max={50} step={0.5} onChange={(v) => onChange({ size: v })} />
    </>
  );
}

function EdgePanel({ f }) {
  const editor = useEditor();
  const tool = useEditorState((s) => s.tool);
  const edging = useEditorState((s) => s.edging);
  const doc = useEditorState((s) => s.doc);
  const adding = tool === "fillet" && edging === f.id;
  const n = f.edges.length;
  return (
    <FeatureHeader f={f}>
      <EdgeStyleFields style={f.style} size={f.size} onChange={(patch) => editor.setEdgeStyle(f.id, patch)} />
      <p className="text-xs text-ink/55">
        {n} {n === 1 ? "edge" : "edges"} on {doc.bodies[f.target]?.name ?? "a part"}.{" "}
        {adding ? "Click more edges to add them, or one already done to take it off." : ""}
      </p>
      {adding ? (
        <Button kind="primary" onClick={() => editor.setTool("select")}>Done</Button>
      ) : (
        <Button onClick={() => editor.addEdgesTo(f.id)}>Add or take off edges</Button>
      )}
    </FeatureHeader>
  );
}

function FilletPanel() {
  const editor = useEditor();
  const edgeStyle = useEditorState((s) => s.edgeStyle);
  return (
    <Section title={edgeStyle.style === "fillet" ? "Round edges" : "Bevel edges"}>
      <EdgeStyleFields style={edgeStyle.style} size={edgeStyle.size} onChange={(patch) => editor.set({ edgeStyle: { ...edgeStyle, ...patch } })} />
      <p className="text-xs text-ink/55">Click an edge of a part, where two faces meet. Click more to round them the same way.</p>
      <Button onClick={() => editor.setTool("select")}>Done</Button>
    </Section>
  );
}

function FeaturePanel({ id, live }) {
  const doc = useEditorState((s) => s.doc);
  const f = findFeature(doc, id);
  if (!f) return null;
  switch (f.type) {
    case "sketch":
      return <SketchFeaturePanel f={f} />;
    case "extrude":
      return <ExtrudePanel f={f} live={live} />;
    case "revolve":
      return <RevolvePanel f={f} />;
    case "pattern":
      return <PatternPanel f={f} />;
    case "shell":
      return <ShellPanel f={f} />;
    case "loft":
      return <LoftPanel f={f} />;
    case "sweep":
      return <SweepPanel f={f} />;
    case "preset":
      return <PresetPanel f={f} />;
    case "box":
    case "cylinder":
    case "sphere":
      return <ShapePanel f={f} />;
    case "transform":
      return <TransformPanel f={f} />;
    case "boolean":
      return <BooleanPanel f={f} />;
    case "remove":
      return <RemovePanel f={f} />;
    case "edge":
      return <EdgePanel f={f} />;
    case "mesh":
      return <MeshPanel f={f} />;
    default:
      return <FeatureHeader f={f} />;
  }
}

// --- bodies ----------------------------------------------------------------------

function ColourPicker({ id, quiet = false }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const live = bodies.map((b) => b.id);
  const used = new Set(coloursUsed(doc, live));
  return (
    <div className="space-y-1.5">
      <Swatches filaments={editor.filaments} value={doc.bodies[id]?.colour} onChange={(key) => editor.setColour(id, key)} allowed={(key) => colourAllowed(doc, id, key, live.includes(id) ? live : [...live, id])} />
      {!quiet && <p className="text-[11px] text-ink/45">{used.size} of {MAX_COLOURS} colours used. Up to four colours print for the same price.</p>}
    </div>
  );
}

function CombineWith({ id }) {
  const editor = useEditor();
  const picked = useEditorState((s) => s.combineWith);
  const bodies = useBodies();
  const others = bodies.filter((b) => b.id !== id);
  if (!others.length) return null;
  const tool = others.some((b) => b.id === picked) ? picked : others[0].id;
  return (
    <Section title="Combine with another part">
      <BodyPicker label="Part" value={tool} exclude={[id]} onChange={(v) => editor.set({ combineWith: v })} />
      <CombineButtons target={id} tools={[tool]} />
    </Section>
  );
}

function CombineButtons({ target, tools }) {
  const editor = useEditor();
  return (
    <div className="grid grid-cols-3 gap-1.5">
      <Button small onClick={() => editor.combine(target, tools, "join")}>Join</Button>
      <Button small onClick={() => editor.combine(target, tools, "subtract")}>Subtract</Button>
      <Button small onClick={() => editor.combine(target, tools, "intersect")}>Overlap</Button>
    </div>
  );
}

// The face picked, in a colour of its own: a thin layer of it prints in that colour.
function FacePaint({ id, face }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const live = bodies.map((b) => b.id);
  const info = doc.bodies[id];
  const painted = (info?.paint ?? []).find((p) => p.feature === face.feature && p.key === face.key);
  if (!face.planar || !face.feature) return <p className="text-[11px] text-ink/45">Only flat faces can be painted a colour of their own for now.</p>;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-ink/60">This face's colour</p>
      <Swatches label="This face's colour" filaments={editor.filaments} value={painted?.colour ?? info?.colour} onChange={(key) => editor.paintFace(id, face, key)} allowed={(key) => paintAllowed(doc, id, face, key, live.includes(id) ? live : [...live, id])} />
      {painted ? (
        <button type="button" className="text-[11px] font-medium text-ink/60 underline decoration-flame underline-offset-2" onClick={() => editor.paintFace(id, face, null)}>Back to the part's colour</button>
      ) : (
        <p className="text-[11px] text-ink/45">The outer {PAINT_DEPTH} mm of the face prints in the colour you pick.</p>
      )}
    </div>
  );
}

function BodyPanel({ id, face }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const hidden = useEditorState((s) => s.hidden);
  const bodies = useBodies();
  const b = bodies.find((x) => x.id === id);
  const info = doc.bodies[id];
  if (!info) return null;
  const maker = doc.features.find((f) => madeBodies(f).includes(id));
  const faceFeature = face?.feature ? findFeature(doc, face.feature) : null;
  return (
    <>
      <Section>
        <TextField label="Part" value={info.name} onChange={(name) => editor.renameBody(id, name)} />
        <ColourPicker id={id} />
        {b ? (
          <p className="font-mono text-xs text-ink/60">{sizeText(b.bbox)} · {fmt(b.volume / 1000, 1)} cm³</p>
        ) : (
          <p className="text-xs text-ink/50">Nothing of it is left at this point in the history.</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Button small onClick={() => editor.setTool("move")}><Move3d size={14} /> Move</Button>
          <Button small onClick={() => editor.copyBody(id)}><Copy size={14} /> Copy</Button>
          <Button small onClick={() => editor.patternBody(id, "linear")}><Grid2x2 size={14} /> Pattern</Button>
          <Button small onClick={() => editor.patternBody(id, "mirror")}><FlipHorizontal2 size={14} /> Mirror</Button>
          <Button small title="Hollow it out, open on the face picked (or its top)" onClick={() => editor.shellBody(id, face)}><PackageOpen size={14} /> Shell</Button>
          <Button small onClick={() => editor.toggleHidden(id)}>{hidden[id] ? <Eye size={14} /> : <EyeOff size={14} />} {hidden[id] ? "Show" : "Hide"}</Button>
          <Button small kind="danger" onClick={() => editor.removeBody(id)}><Trash2 size={14} /> Delete</Button>
        </div>
        {(maker || faceFeature) && (
          <div className="space-y-1 text-xs text-ink/55">
            {maker && <p>Made by <button type="button" className="font-medium text-ink underline decoration-flame underline-offset-2" onClick={() => editor.select({ kind: "feature", id: maker.id })}>{maker.name}</button>.</p>}
            {faceFeature && faceFeature.id !== maker?.id && <p>This face comes from <button type="button" className="font-medium text-ink underline decoration-flame underline-offset-2" onClick={() => editor.select({ kind: "feature", id: faceFeature.id })}>{faceFeature.name}</button>.</p>}
          </div>
        )}
        {face && <FacePaint id={id} face={face} />}
        {face?.planar && (
          <div className="flex flex-wrap gap-1.5">
            <Button small kind="dark" onClick={() => editor.startSketchOn({ o: face.centroid, n: face.n, ...(face.feature ? { ref: { feature: face.feature, key: face.key } } : {}) }, { target: id })}><PenLine size={14} /> Sketch on this face</Button>
            <Button small onClick={() => editor.set({ library: true })}>Add a preset here…</Button>
          </div>
        )}
      </Section>
      <CombineWith id={id} />
    </>
  );
}

function BodiesPanel({ ids }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const [target, ...tools] = ids;
  return (
    <Section title={`${ids.length} parts`}>
      <p className="text-xs text-ink/55">{doc.bodies[target]?.name} with {tools.map((t) => doc.bodies[t]?.name).join(", ")}.</p>
      <CombineButtons target={target} tools={tools} />
      <Button small kind="danger" onClick={() => editor.deleteSelection()}><Trash2 size={14} /> Delete them</Button>
    </Section>
  );
}

function MovePanel({ id }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const gizmo = useEditorState((s) => s.gizmo);
  const bodies = useBodies();
  const b = bodies.find((x) => x.id === id);
  if (!b) return <Section title="Move"><p className="text-xs text-ink/55">Click a part to move it.</p></Section>;
  const pos = [0, 1, 2].map((i) => (b.bbox.min[i] + b.bbox.max[i]) / 2);
  return (
    <Section title={`Move ${doc.bodies[id]?.name ?? ""}`} aside={<Button kind="primary" small onClick={() => editor.setTool("select")}><Check size={14} /> Done</Button>}>
      <Segmented value={gizmo} onChange={(g) => editor.set({ gizmo: g })} options={[["translate", "Slide"], ["rotate", "Turn"]]} />
      <p className="text-xs text-ink/55">Its middle is at:</p>
      <div className="grid grid-cols-3 gap-2">
        {["X", "Y", "Z"].map((a, i) => (
          <NumberField key={a} label={a} value={pos[i]} compact onChange={(v) => editor.moveBodyTo(id, i, v)} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {["X", "Y", "Z"].map((a, i) => (
          <Button key={a} small title={`Turn 90° about ${a}`} onClick={() => editor.rotateBody(id, [0, 1, 2].map((k) => (k === i ? 90 : 0)))}><Rotate3d size={13} /> 90° {a}</Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button small onClick={() => editor.dropToBed(id)}><ArrowDownToLine size={14} /> Down onto the bed</Button>
        <Button small onClick={() => editor.centreOnBed(id)}><Crosshair size={14} /> Middle of the bed</Button>
      </div>
    </Section>
  );
}

function RegionsPanel({ sel }) {
  const editor = useEditor();
  return (
    <Section title={sel.keys.length === 1 ? "A region" : `${sel.keys.length} regions`}>
      <p className="text-xs text-ink/55">Pull it up into a solid, or into a part to cut it. Shift-click to pick more.</p>
      <Button kind="primary" onClick={() => editor.startExtrude(sel.sketch, sel.keys)}><ArrowUpFromLine size={15} /> Extrude</Button>
    </Section>
  );
}

function PlacingPanel({ placing }) {
  const editor = useEditor();
  const name = placing.kind === "shape" ? { box: "Box", cylinder: "Cylinder", sphere: "Sphere" }[placing.shape] : PRESETS[placing.preset]?.name;
  return (
    <Section title={`Placing: ${name}`}>
      <p className="text-xs text-ink/55">{editor.placingNew() ? "Click the bed, or a flat face to stand it on." : "Click a flat face of a part to put it there."} You can change its sizes and position after.</p>
      <Button small onClick={() => editor.escape()}><X size={14} /> Cancel</Button>
    </Section>
  );
}

function PriceSection() {
  const editor = useEditor();
  const price = usePrice();
  const material = useEditorState((s) => s.material);
  if (!price) return null;
  const hours = price.hours < 1 ? `${Math.max(10, Math.round((price.hours * 60) / 5) * 5)} min` : `${Math.round(price.hours * 2) / 2} h`;
  return (
    <Section title="Price">
      <p className="font-display text-2xl font-semibold">≈ {priceText(price)}</p>
      <p className="text-xs text-ink/60">About {Math.max(1, Math.round(price.grams))} g of {material}, {hours} of printing.{price.atMinimum ? " That's the smallest order, so it's the minimum price." : ""}</p>
      <Segmented value={material} onChange={(m) => editor.set({ material: m })} options={MATERIALS.map((m) => [m, m])} />
      <p className="text-[11px] text-ink/45">A ballpark from its size. Up to four colours cost the same. I confirm the price when I check your design.</p>
    </Section>
  );
}

function DesignPanel() {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const bodies = useBodies();
  const ext = extentOf(bodies);
  const colours = new Set(coloursUsed(doc, bodies.map((b) => b.id)));
  return (
    <>
      <Section title="Design">
        <TextField label="Name" value={doc.name} maxLength={80} onChange={(name) => editor.rename(name)} />
        <NumberField label="Fit clearance" hint="(a side, for holes, nuts and threads)" value={doc.clearance} min={0} max={1} step={0.05} onChange={(v) => editor.setClearance(v)} />
        {ext ? (
          <div className="space-y-1 text-xs text-ink/60">
            <p className="font-mono">{ext.size.map((v) => fmt(v)).join(" × ")} mm overall</p>
            <p>{bodies.length} part{bodies.length === 1 ? "" : "s"} in {colours.size} colour{colours.size === 1 ? "" : "s"}.</p>
            <p className={clsx(ext.fits ? "text-emerald-700" : "font-medium text-flame-600")}>
              {ext.fits ? "Fits the 256 mm build box." : ext.tooBig ? "Too big for the 256 mm build box: it'd need splitting." : ext.below ? "Part of it is below the bed. Select it and use Move > Down onto the bed." : "Part of it is off the bed: move it in."}
            </p>
          </div>
        ) : (
          <p className="text-xs text-ink/50">Nothing made yet.</p>
        )}
      </Section>
      <PriceSection />
      <Section title="Keys">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-ink/60">
          {[["S", "Sketch"], ["L R C A G", "Line, rectangle, circle, arc, polygon"], ["E", "Extrude"], ["T", "Text"], ["P", "Presets"], ["M", "Move"], ["F / H", "Fit the view / home"], ["Esc", "Back out"], ["Del", "Delete"], ["Ctrl Z", "Undo"]].map(([k, v]) => (
            <div key={k} className="contents"><dt className="font-mono text-ink/80">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </Section>
    </>
  );
}

// What the panel shows, or null for nothing (a phone hides the sheet then).
export function useInspectorTopic() {
  const sketch = useEditorState((s) => s.sketch);
  const extrude = useEditorState((s) => s.extrude);
  const placing = useEditorState((s) => s.placing);
  const tool = useEditorState((s) => s.tool);
  const selection = useEditorState((s) => s.selection);
  if (sketch) return "sketch";
  if (extrude) return "extrude";
  if (placing) return "placing";
  if (tool === "move") return "move";
  if (selection) return selection.kind;
  if (tool === "fillet") return "fillet";
  return null;
}

export function Inspector() {
  const topic = useInspectorTopic();
  const selection = useEditorState((s) => s.selection);
  const extrude = useEditorState((s) => s.extrude);
  const placing = useEditorState((s) => s.placing);
  switch (topic) {
    case "sketch":
      return <SketchPanel />;
    case "extrude":
      return <FeaturePanel id={extrude.id} live />;
    case "placing":
      return <PlacingPanel placing={placing} />;
    case "fillet":
      return <FilletPanel />;
    case "move":
      return <MovePanel id={selection?.kind === "body" ? selection.id : null} />;
    case "feature":
      return <FeaturePanel id={selection.id} />;
    case "body":
      return <BodyPanel id={selection.id} face={selection.face} />;
    case "bodies":
      return <BodiesPanel ids={selection.ids} />;
    case "regions":
      return <RegionsPanel sel={selection} />;
    default:
      return <DesignPanel />;
  }
}

