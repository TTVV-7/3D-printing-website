// The editor: the design being made, its undo history, what's selected and
// which tool is out, and every change a click or a field can make. The view
// (viewport/) and the panels (ui/) read the store and call these; the
// kernel worker rebuilds the bodies whenever the design changes.

import {
  addConstraints, addEntities, addFeature, colourAllowed, paintAllowed, paintFace as paintFaceIn, deleteBody, dependents, emptyDoc, findFeature, lastMoveOf, madeBodies, madeBody, modeOf, newFeatureName, partBodies, readDoc,
  removeConstraints, removeEntities, removeFeature, renameFeature, setBody, summary, takeId, updateEntity, updateFeature, withBody, withParts, sketchUsed, BED, DEFAULT_COLOUR, MAX_COLOURS,
} from "../model/doc.js";
import { TEMPLATES, addTemplate } from "../model/templates.js";
import { PRESETS, presetMode, presetParams } from "../kernel/presets.js";
import { frameFrom } from "../kernel/frame.js";
import { designBytes, fileSlug, readDesignBytes, to3mf, toStl } from "../export/formats.js";
import { createStore } from "./store.js";
import { designPrice, priceText } from "./price.js";
import { importFile } from "./importer.js";
import { defaultAxis } from "../kernel/revolve.js";
import { pickRegions, sketchRegions } from "../kernel/sketch.js";
import { CONSTRAINT_NAMES, inferConstraints, isDimension, rankOf, solve } from "../kernel/constraints.js";

const SAVE_KEY = "printyours.design.v1";
// Changes to one thing this close together undo as one (a drag, typing).
const MERGE_MS = 1200;
const UNDO_LIMIT = 150;
export const SKETCH_TOOLS = ["line", "rect", "circle", "arc", "polygon"];

export const HINTS = {
  select: "Click a part or a face. Drag to turn the view, right-drag to pan, scroll or pinch to zoom.",
  plane: "Pick a plane or a flat face of a part to sketch on.",
  pointer: "Drag a point or a curve, click one to size it, shift-click two to constrain them.",
  line: "Click to add points. Double-click or press Enter to stop. Type a length after a click.",
  rect: "Click one corner, then the opposite one. Type the width after the first click.",
  circle: "Click the centre, then the edge. Type a diameter after the first click.",
  arc: "Click where it starts, where it ends, then a point it passes through.",
  polygon: "Click the centre, then a corner. Type the size across the flats after the first click.",
  place: "Click a flat face of a part to put it there.",
  placeNew: "Click the bed, or a flat face to stand it on.",
  placeText: "Click a flat face to raise, engrave or inlay the text there, or the bed for letters of their own.",
  move: "Drag the arrows to move it, or type how far in the panel.",
  extrude: "Drag the arrow or type a distance. Click a region to add it or leave it out.",
  fillet: "Click edges to round them. Fillet or chamfer and the size are in the panel.",
};

function loadSaved(storage) {
  try {
    const text = storage?.getItem(SAVE_KEY);
    return text ? readDoc(text) : null;
  } catch {
    return null;
  }
}

// Face id -> { body, face } for a build, made once.
const faceIndexes = new WeakMap();
export function faceIndex(built) {
  if (!built) return new Map();
  let index = faceIndexes.get(built);
  if (!index) {
    index = new Map();
    for (const b of built.bodies) for (const f of b.faces ?? []) index.set(f.id, { body: b.id, face: f });
    faceIndexes.set(built, index);
  }
  return index;
}

// The body a face (by its feature and key) is on now, or null.
export function bodyOfRef(built, ref) {
  if (!built || !ref) return null;
  for (const b of built.bodies) if (b.faces?.some((f) => f.feature === ref.feature && f.key === ref.key)) return b.id;
  return null;
}

// The parts that go along when a part is moved or turned: those made with it
// (a name keyring's letters), inlays set into it and lettering of its own
// standing on one of its faces, and theirs in turn.
export function companions(doc, built, bodyId) {
  const going = new Set([bodyId]);
  const todo = [bodyId];
  while (todo.length) {
    const id = todo.pop();
    for (const f of doc.features) {
      if (f.type !== "preset") continue;
      const on = f.target ?? (PRESETS[f.preset]?.fonts && f.at?.ref ? bodyOfRef(built, f.at.ref) : null);
      const goes = madeBody(f) === id ? partBodies(f) : on === id ? madeBodies(f) : [];
      for (const b of goes) {
        if (going.has(b) || !doc.bodies[b]) continue;
        going.add(b);
        todo.push(b);
      }
    }
  }
  going.delete(bodyId);
  return [...going];
}

// The bodies built and not empty, in order.
export const liveBodies = (built) => (built?.bodies ?? []).filter((b) => !b.empty);

// Overall size and whether it fits the build box: { min, max, size, fits, below }.
export function extentOf(bodies) {
  if (!bodies.length) return null;
  const min = [0, 1, 2].map((i) => Math.min(...bodies.map((b) => b.bbox.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...bodies.map((b) => b.bbox.max[i])));
  const size = max.map((v, i) => v - min[i]);
  const eps = 0.01;
  const inside = min[0] >= -BED.x / 2 - eps && max[0] <= BED.x / 2 + eps && min[1] >= -BED.y / 2 - eps && max[1] <= BED.y / 2 + eps && max[2] <= BED.z + eps;
  return { min, max, size, fits: inside && min[2] >= -eps, tooBig: size[0] > BED.x + eps || size[1] > BED.y + eps || size[2] > BED.z + eps, below: min[2] < -eps, outside: !inside };
}

// Where something w × d goes beside what's already on the bed: to the right,
// the left, in front or behind, the first of those where it stays on the bed.
export function besideSpot(ext, w, d, gap = 10) {
  const hx = BED.x / 2, hy = BED.y / 2;
  const clamp = (v, h, half) => Math.min(Math.max(v, -h + half), h - half);
  const midX = clamp((ext.min[0] + ext.max[0]) / 2, hx, w / 2);
  const midY = clamp((ext.min[1] + ext.max[1]) / 2, hy, d / 2);
  const spots = [
    [ext.max[0] + gap + w / 2, midY],
    [ext.min[0] - gap - w / 2, midY],
    [midX, ext.min[1] - gap - d / 2],
    [midX, ext.max[1] + gap + d / 2],
  ];
  return spots.find(([x, y]) => Math.abs(x) + w / 2 <= hx && Math.abs(y) + d / 2 <= hy) ?? spots[0];
}

// Lettering's size and width for the room around `frame.o` on a flat face:
// { size, width } where the face is smaller than the defaults want, else {}.
export function fitToFace(built, face, frame, params = {}) {
  const body = built?.bodies.find((b) => b.faces?.some((f) => f.id === face.id));
  if (!body?.triFace) return {};
  const P = body.positions;
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (let t = 0; t < body.triFace.length; t++) {
    if (body.triFace[t] !== face.id) continue;
    for (let k = 0; k < 3; k++) {
      const d = [0, 1, 2].map((i) => P[9 * t + 3 * k + i] - frame.o[i]);
      const u = d[0] * frame.x[0] + d[1] * frame.x[1] + d[2] * frame.x[2];
      const v = d[0] * frame.y[0] + d[1] * frame.y[1] + d[2] * frame.y[2];
      lo[0] = Math.min(lo[0], u); hi[0] = Math.max(hi[0], u);
      lo[1] = Math.min(lo[1], v); hi[1] = Math.max(hi[1], v);
    }
  }
  if (!Number.isFinite(lo[0])) return {};
  const MARGIN = 1;
  const across = 2 * Math.min(hi[0], -lo[0]) - 2 * MARGIN;
  const up = 2 * Math.min(hi[1], -lo[1]) - 2 * MARGIN;
  const out = {};
  const size = PRESETS.text.defaults.size;
  // A capital's height is about 0.7 of a line's, ascenders and descenders and all.
  if (params.size === undefined && up * 0.7 < size) out.size = Math.max(3, Math.floor(up * 0.7 * 2) / 2);
  if (params.width === undefined && across > 0) out.width = Math.max(5, Math.floor(across));
  return out;
}

export function createEditor({ kernel, filaments, storage = globalThis.localStorage ?? null, track = () => {} }) {
  const saved = loadSaved(storage);
  const store = createStore({
    doc: saved ?? emptyDoc(),
    restored: Boolean(saved?.features.length),
    past: [],
    future: [],
    merge: null,
    built: null,
    builtDoc: null,
    building: false,
    kernel: kernel.status,
    kernelMessage: null,
    tool: "select",
    sketchTool: "rect",
    selection: null,
    sketch: null,
    draft: null,
    extrude: null,
    placing: null,
    upTo: null,
    hidden: {},
    panel: "parts",
    sheet: null,
    library: false,
    quote: null,
    posting: false,
    toast: null,
    grid: 1,
    polygonSides: 6,
    gizmo: "translate",
    confirm: null,
    combineWith: null,
    // The fillet tool: the fillet or chamfer being added to, and how the next one starts.
    edging: null,
    edgeStyle: { style: "fillet", size: 2 },
    material: "PLA",
    importing: null,
    view: 0,
  });
  const get = store.get;
  const set = store.set;
  const filament = (key) => filaments.find((f) => f.key === key) ?? filaments.find((f) => f.key === DEFAULT_COLOUR) ?? filaments[0];

  // --- the kernel ---------------------------------------------------------------

  let asked = null;
  function rebuild() {
    const { doc, upTo, kernel: status } = get();
    if (status !== "ready") return;
    if (asked && asked.doc === doc && asked.upTo === upTo) return;
    asked = { doc, upTo };
    set({ building: true });
    kernel.build(doc, { upTo }).then(
      (result) => {
        if (!result) return;
        const now = get();
        set({ built: result, builtDoc: doc, building: !(now.doc === doc && now.upTo === upTo) });
      },
      (err) => {
        set({ building: false });
        toast(`The model couldn't be rebuilt: ${err.message}`, "error");
      },
    );
  }
  function kernelStatus(status, message) {
    set({ kernel: status, kernelMessage: message });
    if (status === "ready") rebuild();
  }

  // --- saving -------------------------------------------------------------------

  let saveTimer = null;
  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      storage?.setItem(SAVE_KEY, JSON.stringify(get().doc));
    } catch {
      // Full or blocked storage: the design still works, it just won't be there next visit.
    }
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  store.subscribe((s, prev) => {
    if (s.doc !== prev.doc || s.upTo !== prev.upTo) rebuild();
    if (s.doc !== prev.doc) saveSoon();
  });

  // --- changes and undo -----------------------------------------------------------

  // Makes `doc` the design, undoable. `merge`: a key; changes with the same
  // key close together undo as one.
  function commit(doc, { merge = null } = {}) {
    const s = get();
    if (doc === s.doc) return;
    const now = Date.now();
    const merging = merge && s.merge?.key === merge && now - s.merge.at < MERGE_MS;
    set({
      doc,
      past: merging ? s.past : [...s.past.slice(-(UNDO_LIMIT - 1)), s.doc],
      future: [],
      merge: merge ? { key: merge, at: now } : null,
      restored: false,
    });
  }

  // After an undo or an open: sessions and selections that point at what's
  // gone are put away.
  function reconcile() {
    const s = get();
    const patch = {};
    if (s.sketch && !findFeature(s.doc, s.sketch.id)) Object.assign(patch, { sketch: null, draft: null, tool: "select", upTo: null });
    if (s.extrude && !findFeature(s.doc, s.extrude.id)) patch.extrude = null;
    const sel = s.selection;
    if (sel?.kind === "feature" && !findFeature(s.doc, sel.id)) patch.selection = null;
    if (sel?.kind === "body" && !s.doc.bodies[sel.id]) patch.selection = null;
    if (sel?.kind === "bodies" && sel.ids.some((id) => !s.doc.bodies[id])) patch.selection = null;
    if (sel?.kind === "entities") {
      const sk = findFeature(s.doc, sel.sketch);
      const ids = sel.ids.filter((id) => sk?.entities?.some((e) => e.id === id));
      const refs = sel.refs?.filter((r) => ["o", "x", "y"].includes(r) || ids.includes(r.split(":")[0]));
      if (ids.length !== sel.ids.length) patch.selection = ids.length || refs?.length ? { ...sel, ids, refs } : null;
    }
    if (sel?.kind === "regions" && !findFeature(s.doc, sel.sketch)) patch.selection = null;
    if (sel?.kind === "constraint" && !findFeature(s.doc, sel.sketch)?.constraints?.some((c) => c.id === sel.id)) patch.selection = null;
    set(patch);
  }

  function undo() {
    const s = get();
    if (s.draft) return set({ draft: null });
    if (!s.past.length) return;
    set({ doc: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.doc, ...s.future], merge: null });
    reconcile();
  }

  function redo() {
    const s = get();
    if (!s.future.length) return;
    set({ doc: s.future[0], past: [...s.past, s.doc], future: s.future.slice(1), merge: null });
    reconcile();
  }

  let toastId = 0;
  function toast(text, level = "info", ms = level === "error" ? 6000 : 3500) {
    const id = ++toastId;
    set({ toast: { text, level, id } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, ms);
  }

  // --- tools and selection --------------------------------------------------------

  function select(selection) {
    set({ selection, confirm: null });
  }

  // Puts away whatever's half done (a drawing, a placement), keeping what's made.
  function settle() {
    const s = get();
    if (s.extrude) finishExtrude();
    set({ draft: null, placing: null, confirm: null });
  }

  function setTool(tool) {
    const s = get();
    if (SKETCH_TOOLS.includes(tool) || tool === "pointer") {
      if (!s.sketch) {
        beginSketch(tool === "pointer" ? "rect" : tool);
        return;
      }
      set({ tool, sketchTool: tool === "pointer" ? s.sketchTool : tool, draft: null, selection: tool === "pointer" ? s.selection : null });
      return;
    }
    if (s.sketch) finishSketch({ extrude: false });
    settle();
    if (tool === "fillet") return set({ tool: "fillet", edging: null, selection: null, library: false });
    if (s.edging) set({ edging: null });
    if (tool === "move") {
      const body = selectedBody();
      set({ tool: "move", selection: body ? { kind: "body", id: body } : null });
      return;
    }
    set({ tool, library: tool === "place" ? get().library : false });
  }

  function escape() {
    const s = get();
    if (s.confirm) return set({ confirm: null });
    if (s.quote) return set({ quote: null });
    if (s.library) return set({ library: false });
    if (s.draft) return set({ draft: null });
    if (s.extrude) return cancelExtrude();
    if (s.placing) return set({ placing: null, tool: "select" });
    if (s.sketch) {
      if (s.tool !== "pointer") return set({ tool: "pointer", selection: null });
      if (s.selection) return select(null);
      return finishSketch({ extrude: false });
    }
    if (s.tool !== "select") return set({ tool: "select", edging: null });
    if (s.selection) return select(null);
  }

  function selectedBody() {
    const sel = get().selection;
    if (sel?.kind === "body") return sel.id;
    if (sel?.kind === "bodies") return sel.ids[0];
    return null;
  }

  // A click on a body: select it (shift or ctrl adds it to those selected).
  function pickBody(id, face = null, { add = false } = {}) {
    const sel = get().selection;
    if (add && (sel?.kind === "body" || sel?.kind === "bodies")) {
      const ids = sel.kind === "body" ? [sel.id] : sel.ids;
      const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
      select(next.length === 1 ? { kind: "body", id: next[0] } : next.length ? { kind: "bodies", ids: next } : null);
      return;
    }
    select({ kind: "body", id, face });
  }

  function toggleHidden(id) {
    const hidden = { ...get().hidden };
    if (hidden[id]) delete hidden[id];
    else hidden[id] = true;
    set({ hidden });
  }

  // --- sketches -------------------------------------------------------------------

  function beginSketch(tool = null) {
    const sel = get().selection;
    settle();
    set({ tool: "plane", sketchTool: tool ?? get().sketchTool, selection: null, library: false });
    // A flat face picked already: sketch on it, without asking for it again.
    const face = sel?.kind === "body" ? sel.face : null;
    if (face?.planar) {
      const frame = frameFrom(face.centroid, face.n);
      startSketchOn({ o: frame.o, n: frame.n, x: frame.x, ...(face.feature ? { ref: { feature: face.feature, key: face.key } } : {}) }, { target: sel.id });
    }
  }

  // Starts a sketch on a plane (`at`: { base } or { o, n, x, ref }); `target`
  // is the body of the face it's on, if any.
  function startSketchOn(at, { target = null } = {}) {
    const [doc, f] = addFeature(get().doc, { type: "sketch", at, entities: [] });
    commit(doc);
    set({ sketch: { id: f.id, target, fresh: true }, tool: get().sketchTool, selection: null, draft: null, view: get().view + 1 });
    track("Design sketch started");
  }

  function editSketch(id) {
    const s = get();
    const index = s.doc.features.findIndex((f) => f.id === id);
    if (index < 0) return;
    settle();
    const f = s.doc.features[index];
    set({
      sketch: { id, target: bodyOfRef(s.built, f.at?.ref), fresh: false },
      upTo: index + 1 < s.doc.features.length ? index + 1 : null,
      tool: "pointer",
      selection: null,
      view: s.view + 1,
    });
  }

  // Leaves the sketch. A new sketch with closed shapes goes straight to
  // pulling them up (Shapr3D does the same); an empty one is dropped.
  function finishSketch({ extrude = true } = {}) {
    const s = get();
    if (!s.sketch) return;
    const f = findFeature(s.doc, s.sketch.id);
    const session = s.sketch;
    set({ sketch: null, draft: null, tool: "select", upTo: null, selection: null });
    if (!f) return;
    if (!f.entities?.length && session.fresh) {
      commit(removeFeature(get().doc, f.id));
      return;
    }
    const used = sketchUsed(get().doc, f.id);
    if (extrude && session.fresh && !used) {
      // Its regions come with the next build; wait for it.
      const check = () => {
        const now = get();
        // Something else started meanwhile: leave it be.
        if (now.sketch || now.extrude || now.tool !== "select" || !findFeature(now.doc, f.id)) return true;
        if (now.builtDoc !== now.doc) return false;
        const built = now.built?.sketches?.find((k) => k.id === f.id);
        if (built?.regions.length) startExtrude(f.id, null, { target: session.target });
        return true;
      };
      if (!check()) {
        const off = store.subscribe(() => {
          if (check()) off();
        });
      }
    }
  }

  // A curve drawn: added with the constraints where it was drawn gives it
  // (its ends on others joined, level lines kept level).
  function addEntity(entity) {
    const s = get();
    if (!s.sketch) return null;
    let [doc, made] = addEntities(s.doc, s.sketch.id, [entity]);
    const sk = findFeature(doc, s.sketch.id);
    const inferred = inferConstraints(sk.entities, made[0]);
    if (inferred.length) [doc] = addConstraints(doc, s.sketch.id, inferred);
    commit(doc);
    return made[0];
  }

  const sketchFor = (s = get()) => {
    const id = s.sketch?.id ?? s.selection?.sketch;
    return id ? findFeature(s.doc, id) : null;
  };

  // A curve changed by hand (the inspector's fields): it's kept as typed and
  // the rest of the sketch follows its constraints; if they won't let it be,
  // it goes as near as they allow.
  function changeEntity(entity) {
    const s = get();
    const sk = sketchFor(s);
    if (!sk) return;
    const cons = sk.constraints ?? [];
    if (!cons.length) return commit(updateEntity(s.doc, sk.id, entity), { merge: `entity:${entity.id}` });
    const tried = sk.entities.map((e) => (e.id === entity.id ? entity : e));
    let r = solve(tried, cons, { hold: [entity.id] });
    if (!r.ok) {
      r = solve(sk.entities, cons, { drag: { id: entity.id, to: entity } });
      if (!r.ok) return toast("Its constraints won't let it change that way.");
      toast("Its constraints hold it: change or remove them to go further.");
    }
    commit(updateFeature(s.doc, sk.id, { entities: r.entities }), { merge: `entity:${entity.id}` });
  }

  // A point or a curve dragged in the sketch (the view calls this as the
  // pointer moves; one drag undoes as one). `drag` as kernel/constraints.js
  // solve() takes it.
  function dragSketch(drag, key) {
    const s = get();
    const sk = sketchFor(s);
    if (!sk) return false;
    const r = solve(sk.entities, sk.constraints ?? [], { drag });
    if (!r.ok) return false;
    commit(updateFeature(s.doc, sk.id, { entities: r.entities }), { merge: `drag:${key}` });
    return true;
  }

  // A constraint added (from constraintsFor): the sketch moves to keep it,
  // unless it can't, or the others already hold it.
  function addConstraint(c) {
    const s = get();
    const sk = sketchFor(s);
    if (!sk) return;
    const cons = sk.constraints ?? [];
    const next = [...cons, c];
    const r = solve(sk.entities, next, { hold: [] });
    const name = CONSTRAINT_NAMES[c.type] ?? "That";
    if (!r.ok) return toast(`${name} can't hold with the sketch's other constraints.`, "error");
    if (rankOf(r.entities, next) <= rankOf(sk.entities, cons)) return toast(`The other constraints already hold that: no ${name.toLowerCase()} needed.`);
    const [doc, made] = addConstraints(updateFeature(s.doc, sk.id, { entities: r.entities }), sk.id, [c]);
    commit(doc);
    track("Design constraint", { type: c.type });
    if (isDimension(c)) set({ selection: { kind: "constraint", sketch: sk.id, id: made[0].id, fresh: true } });
  }

  // A dimension's value typed in: the sketch follows.
  function setConstraintValue(id, value) {
    const s = get();
    const sk = sketchFor(s);
    const c = sk?.constraints?.find((k) => k.id === id);
    const v = Number(value);
    if (!c || !Number.isFinite(v) || v < 0) return;
    const cons = sk.constraints.map((k) => (k.id === id ? { ...k, value: v } : k));
    const r = solve(sk.entities, cons);
    if (!r.ok) return toast("The sketch can't take that size with its other constraints.", "error");
    commit(updateFeature(s.doc, sk.id, { entities: r.entities, constraints: cons }), { merge: `constraint:${id}` });
  }

  function removeConstraint(id) {
    const s = get();
    const sk = sketchFor(s);
    if (!sk) return;
    commit(removeConstraints(s.doc, sk.id, [id]));
    if (s.selection?.kind === "constraint" && s.selection.id === id) select(null);
  }

  function deleteEntities(ids) {
    const s = get();
    const sk = s.sketch?.id;
    if (!sk || !ids.length) return;
    commit(removeEntities(s.doc, sk, ids));
    select(null);
  }

  // --- fillets and chamfers -------------------------------------------------------

  const sameFace = (p, q) => p?.feature === q?.feature && p?.key === q?.key;
  const sameEdge = (e, g) => (sameFace(e.a, g.a) && sameFace(e.b, g.b)) || (sameFace(e.a, g.b) && sameFace(e.b, g.a));

  // An edge clicked with the fillet tool ({ body, a, b, at }, a and b the
  // faces either side): added to the fillet being made on that part, taken
  // off it if it's there, or the start of a new one.
  function pickEdge(edge) {
    const s = get();
    if (!edge.a?.feature || !edge.b?.feature) return toast("That edge can't be rounded: its faces have no names to find them by.");
    const cur = s.edging ? findFeature(s.doc, s.edging) : null;
    const item = { a: edge.a, b: edge.b, at: edge.at.map((v) => Math.round(v * 1000) / 1000) };
    // Only faces made before the fillet can go in it (not its own, or a later feature's).
    const order = (id) => s.doc.features.findIndex((g) => g.id === id);
    const before = cur && order(edge.a.feature) < order(cur.id) && order(edge.b.feature) < order(cur.id);
    if (cur && cur.target === edge.body && before) {
      const has = cur.edges.some((e) => sameEdge(e, item));
      const edges = has ? cur.edges.filter((e) => !sameEdge(e, item)) : [...cur.edges, item];
      if (!edges.length) {
        commit(removeFeature(s.doc, cur.id));
        return set({ edging: null, selection: null });
      }
      commit(updateFeature(s.doc, cur.id, { edges }));
      return set({ selection: { kind: "feature", id: cur.id } });
    }
    const { style, size } = s.edgeStyle;
    const [doc, f] = addFeature(s.doc, { type: "edge", target: edge.body, style, size, edges: [item] });
    commit(doc);
    set({ edging: f.id, selection: { kind: "feature", id: f.id } });
    track("Design fillet", { style });
  }

  // A fillet's or chamfer's kind or size; the next one starts the same.
  function setEdgeStyle(id, patch) {
    const s = get();
    const f = findFeature(s.doc, id);
    if (!f) return;
    const next = { ...f, ...patch };
    const rename = patch.style && /^(Fillet|Chamfer) \d+$/.test(f.name) ? { name: newFeatureName(s.doc, next) } : {};
    changeFeature(id, { ...patch, ...rename });
    set({ edgeStyle: { style: next.style, size: next.size } });
  }

  // --- extrude --------------------------------------------------------------------

  function startExtrude(sketchId, regions = null, { target = null, distance = 10 } = {}) {
    const s = get();
    const sk = findFeature(s.doc, sketchId);
    if (!sk) return;
    const onBody = target ?? bodyOfRef(s.built, sk.at?.ref);
    const mode = onBody ? (distance >= 0 ? "join" : "cut") : "new";
    const [doc, f] = addFeature(s.doc, { type: "extrude", sketch: sketchId, regions, distance, symmetric: false, through: false, mode, target: onBody ?? null });
    commit(doc);
    set({ extrude: { id: f.id, auto: Boolean(onBody) }, selection: { kind: "feature", id: f.id }, tool: "select" });
  }

  function setExtrude(patch, { explicitMode = false } = {}) {
    const s = get();
    if (!s.extrude && s.selection?.kind !== "feature") return;
    const id = s.extrude?.id ?? s.selection.id;
    let f = findFeature(s.doc, id);
    if (!f || f.type !== "extrude") return;
    let next = { ...f, ...patch };
    if (s.extrude?.auto && !explicitMode && patch.distance !== undefined && f.target && next.mode !== "new" && next.mode !== "intersect") {
      next.mode = next.distance < 0 ? "cut" : "join";
    }
    if (explicitMode && s.extrude) set({ extrude: { ...s.extrude, auto: false } });
    let doc = s.doc;
    if (next.mode === "new") [doc, next] = withBody(doc, next);
    if (next.mode !== "new" && !next.target) {
      const fallback = liveBodies(s.built)[0]?.id ?? null;
      next.target = fallback;
    }
    commit(updateFeature(doc, id, next), { merge: `feature:${id}:${Object.keys(patch).join(",")}` });
  }

  // Adds a region to the extrude, or leaves it out (at least one stays).
  function toggleRegion(key) {
    const s = get();
    const f = s.extrude && findFeature(s.doc, s.extrude.id);
    if (!f) return;
    const built = s.built?.sketches?.find((k) => k.id === f.sketch);
    const current = f.regions?.length ? f.regions : (built?.regions ?? []).filter((r) => r.solid).map((r) => r.key);
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    if (!next.length) return toast("An extrude needs at least one region.");
    commit(updateFeature(s.doc, f.id, { regions: next }));
  }

  function finishExtrude() {
    const s = get();
    if (!s.extrude) return;
    const f = findFeature(s.doc, s.extrude.id);
    set({ extrude: null, selection: f ? { kind: "body", id: madeBody(f) ?? f.target } : null });
    track("Design extrude", { mode: f?.mode ?? "none" });
  }

  function cancelExtrude() {
    const s = get();
    if (!s.extrude) return;
    const id = s.extrude.id;
    set({ extrude: null, selection: null });
    commit(removeFeature(get().doc, id));
  }

  // --- revolve ---------------------------------------------------------------------

  // Turns a sketch's shapes about an axis: a line they stand beside if there
  // is one, else a sketch axis they don't cross. On a part's face, it joins
  // that part, as an extrude does.
  function startRevolve(sketchId, regions = null) {
    const s = get();
    if (s.sketch) finishSketch({ extrude: false });
    const sk = findFeature(get().doc, sketchId);
    if (!sk) return;
    const found = sketchRegions(sk.entities ?? []);
    const picked = pickRegions(found, regions).regions;
    if (!picked.length) return toast("Draw a closed shape in the sketch first, then turn it with Revolve.");
    const axis = defaultAxis(sk.entities, picked);
    if (!axis) return toast("Draw a line beside the shape to turn it about, then Revolve.");
    const onBody = bodyOfRef(get().built, sk.at?.ref);
    const [doc, f] = addFeature(get().doc, { type: "revolve", sketch: sketchId, regions, axis, angle: 360, mode: onBody ? "join" : "new", target: onBody ?? null });
    commit(doc);
    set({ extrude: null, selection: { kind: "feature", id: f.id }, tool: "select" });
    track("Design revolve");
  }

  function setRevolve(id, patch) {
    const s = get();
    let f = findFeature(s.doc, id);
    if (!f || f.type !== "revolve") return;
    let next = { ...f, ...patch };
    let doc = s.doc;
    if (next.mode === "new") [doc, next] = withBody(doc, next);
    if (next.mode !== "new" && !next.target) next.target = liveBodies(s.built).find((b) => b.id !== f.body)?.id ?? null;
    commit(updateFeature(doc, id, next), { merge: `feature:${id}:${Object.keys(patch).join(",")}` });
  }

  // Move a sketch's plane off its base or face: offset along the normal (mm), tilt about the sketch's X (°).
  function setSketchPlane(id, patch) {
    const f = findFeature(get().doc, id);
    if (!f || f.type !== "sketch") return;
    const at = { ...(f.at ?? {}) };
    for (const k of ["offset", "tilt"]) {
      if (!(k in patch)) continue;
      const v = Number(patch[k]) || 0;
      if (v) at[k] = k === "tilt" ? Math.max(-89, Math.min(89, v)) : v;
      else delete at[k];
    }
    commit(updateFeature(get().doc, id, { ...f, at }), { merge: `feature:${id}:plane:${Object.keys(patch).join(",")}` });
  }

  // A loft from this sketch's profile to the next loose sketch's (or the one before).
  function startLoft(sketchId) {
    const doc = get().doc;
    const closed = (g) => g.type === "sketch" && sketchRegions(g.entities ?? []).regions.length > 0;
    const sketches = doc.features.filter(closed);
    const at = sketches.findIndex((g) => g.id === sketchId);
    if (at < 0) return toast("Draw a closed shape in the sketch first.");
    const free = (g) => g.id !== sketchId && !sketchUsed(doc, g.id);
    const other = sketches.slice(at + 1).find(free) ?? [...sketches.slice(0, at)].reverse().find(free);
    if (!other) return toast("Sketch a second profile on another plane (give it an offset), then Loft between them.");
    const order = doc.features.indexOf(other) > doc.features.indexOf(sketches[at]) ? [sketchId, other.id] : [other.id, sketchId];
    const [next, f] = addFeature(doc, { type: "loft", sections: order.map((sketch) => ({ sketch })), mode: "new" });
    commit(next);
    set({ extrude: null, selection: { kind: "feature", id: f.id }, tool: "select" });
    track("Design loft");
  }

  // This sketch's shape swept along another sketch's lines and arcs.
  function startSweep(sketchId) {
    const doc = get().doc;
    const sk = findFeature(doc, sketchId);
    if (!sk || !sketchRegions(sk.entities ?? []).regions.length) return toast("Draw a closed shape in the sketch first: that's what gets swept.");
    const others = doc.features.filter((g) => g.type === "sketch" && g.id !== sketchId && !sketchUsed(doc, g.id) && (g.entities ?? []).length);
    // A sketch of open lines or arcs first: that's a path.
    const path = others.find((g) => sketchRegions(g.entities).open?.length) ?? others[0];
    if (!path) return toast("Draw the path in another sketch (lines and arcs joined end to end), then Sweep.");
    const [next, f] = addFeature(doc, { type: "sweep", sketch: sketchId, path: path.id, mode: "new" });
    commit(next);
    set({ extrude: null, selection: { kind: "feature", id: f.id }, tool: "select" });
    track("Design sweep");
  }

  // A loft's or a sweep's settings.
  function setLoft(id, patch) {
    const s = get();
    const f = findFeature(s.doc, id);
    if (!f || (f.type !== "loft" && f.type !== "sweep")) return;
    let next = { ...f, ...patch };
    let doc = s.doc;
    if (next.mode === "new") [doc, next] = withBody(doc, next);
    if (next.mode !== "new" && !next.target) next.target = liveBodies(s.built).find((b) => b.id !== f.body)?.id ?? null;
    commit(updateFeature(doc, id, next), { merge: `feature:${id}:${Object.keys(patch).join(",")}` });
  }

  // --- presets and shapes -----------------------------------------------------------

  function beginPlace(placing) {
    settle();
    if (get().sketch) finishSketch({ extrude: false });
    set({ placing, tool: "place", library: false, selection: null });
  }

  // Is the thing being placed its own body (so the bed will do)? Text is
  // either: on the bed it's letters of their own.
  function placingNew(placing = get().placing) {
    if (!placing) return false;
    if (placing.kind === "shape") return true;
    if (PRESETS[placing.preset]?.onBed) return true;
    return presetMode(placing.preset, presetParams(placing.preset, placing.params)) === "new";
  }

  // Puts what's being placed at a click: { point, normal, face: { feature, key, planar, n, centroid } | null, body | null }.
  function placeAt(hit) {
    const s = get();
    const placing = s.placing;
    if (!placing) return;
    const own = placingNew(placing);
    if (!hit.body && !own) return toast("Put it on a flat face of a part.");
    if (hit.face && !hit.face.planar) return toast("Pick a flat face: a round one can't take it.");
    const n = hit.face ? hit.face.n : [0, 0, 1];
    const frame = frameFrom(hit.point, n);
    const at = { o: frame.o, n: frame.n, x: frame.x, ...(hit.face?.feature ? { ref: { feature: hit.face.feature, key: hit.face.key } } : {}) };
    let feature;
    if (placing.kind === "shape") {
      const shape = placing.shape;
      feature = shape === "box" ? { type: "box", size: [20, 20, 20] } : shape === "cylinder" ? { type: "cylinder", diameter: 20, height: 20 } : { type: "sphere", diameter: 20 };
      feature = { ...feature, at, mode: "new" };
    } else {
      const def = PRESETS[placing.preset];
      // Off the bed's own params (text standing alone) when there's no part to go on.
      let params = { ...(placing.params ?? {}), ...(!hit.body && def?.onBed ? def.onBed : {}) };
      // Text on a face: sized to the room there, so it doesn't hang off the edge.
      if (placing.preset === "text" && hit.face && hit.body) params = { ...fitToFace(s.built, hit.face, frame, params), ...params };
      const mode = presetMode(placing.preset, presetParams(placing.preset, params));
      feature = { type: "preset", preset: placing.preset, params, at, ...(mode === "new" ? {} : { target: hit.body }) };
    }
    const [doc, f] = addFeature(s.doc, feature);
    commit(doc);
    set({ placing: null, tool: "select", selection: { kind: "feature", id: f.id } });
    track("Design preset placed", { preset: placing.kind === "shape" ? placing.shape : placing.preset });
  }

  // Changes a feature's numbers (a preset's params, a box's size...).
  function changeFeature(id, patch, mergeKey = null) {
    const s = get();
    const f = findFeature(s.doc, id);
    if (!f) return;
    commit(updateFeature(s.doc, id, patch), { merge: `feature:${id}:${mergeKey ?? Object.keys(patch).join(",")}` });
  }

  // A preset's parameters. One that switches it between a body of its own
  // and a cut (a dowel pin to a dowel hole) gets a body or a part to cut.
  function changeParams(id, patch) {
    const s = get();
    const f = findFeature(s.doc, id);
    if (!f) return;
    let next = { ...f, params: { ...f.params, ...patch } };
    let doc = s.doc;
    if (modeOf(next) === "new") [doc, next] = withBody(doc, next);
    else if (!next.target) {
      const target = bodyOfRef(s.built, next.at?.ref);
      if (!target) return toast(PRESETS[f.preset]?.onBed ? "Put the text on a face of a part to raise, engrave or inlay it." : "Put it on a face of a part to make a hole or a peg.");
      next = { ...next, target };
    }
    [doc, next] = withParts(doc, next);
    commit(updateFeature(doc, id, next), { merge: `feature:${id}:params:${Object.keys(patch).join(",")}` });
  }

  // Starts from a template (templates.js): a keyring, a pet tag, a stencil,
  // added beside what's there, or on its own when `fresh`.
  function useTemplate(key, { fresh = false } = {}) {
    const t = TEMPLATES[key];
    if (!t) return;
    settle();
    if (get().sketch) finishSketch({ extrude: false });
    const s = get();
    const base = fresh ? { ...emptyDoc(t.name), clearance: s.doc.clearance } : s.doc;
    const ext = fresh ? null : extentOf(liveBodies(s.built));
    const at = ext ? besideSpot(ext, t.width, t.depth) : [0, 0];
    const [doc, words] = addTemplate(base, key, at);
    if (fresh) {
      load(doc);
      if (s.doc.features.length) toast("Your last design is one Undo away.", "info", 7000);
    } else {
      commit(doc);
      set({ view: get().view + 1 });
    }
    // Its words selected, ready to be changed.
    set({ library: false, placing: null, tool: "select", selection: { kind: "feature", id: words.id } });
    track("Design template", { template: key });
  }

  // --- bodies ---------------------------------------------------------------------

  function setColour(bodyId, key) {
    const s = get();
    const live = liveBodies(s.built).map((b) => b.id);
    if (!colourAllowed(s.doc, bodyId, key, live.includes(bodyId) ? live : [...live, bodyId])) {
      return toast(`A print can use ${MAX_COLOURS} colours at most (the printer holds four spools). Use a colour already in the design, or change another part first.`);
    }
    commit(setBody(s.doc, bodyId, { colour: key }));
  }

  // A flat face in a colour of its own (key), or back to the part's (null).
  function paintFace(bodyId, face, key) {
    const s = get();
    if (!face?.feature) return toast("That face can't be painted: it has no name to find it by.");
    const live = liveBodies(s.built).map((b) => b.id);
    if (key && !paintAllowed(s.doc, bodyId, face, key, live.includes(bodyId) ? live : [...live, bodyId])) {
      return toast(`A print can use ${MAX_COLOURS} colours at most (the printer holds four spools). Use a colour already in the design.`);
    }
    commit(paintFaceIn(s.doc, bodyId, face, key));
    if (key) track("Design face painted");
  }

  function renameBody(bodyId, name) {
    const s = get();
    commit(setBody(s.doc, bodyId, { name: String(name).slice(0, 60) || s.doc.bodies[bodyId]?.name }), { merge: `rename:${bodyId}` });
  }

  function removeBody(bodyId) {
    const s = get();
    commit(withoutBodies(s, [bodyId]));
    select(null);
    if (s.tool === "move") set({ tool: "select" });
  }

  // The design without these bodies and the parts that go along with them
  // (a keyring's letters, a tag's inlays).
  function withoutBodies(s, ids) {
    let doc = s.doc;
    const going = new Set(ids.flatMap((id) => [id, ...companions(s.doc, s.built, id)]));
    for (const id of going) if (doc.bodies[id]) [doc] = deleteBody(doc, id);
    return doc;
  }

  // Moves a body by `delta` mm; a second drag right after merges into the same move.
  function moveBody(bodyId, delta) {
    const s = get();
    const d = delta.map((v) => Math.round(v * 100) / 100);
    if (d.every((v) => v === 0)) return;
    const last = lastMoveOf(s.doc, bodyId);
    if (last && (last.rotate ?? [0, 0, 0]).every((v) => !v)) {
      commit(updateFeature(s.doc, last.id, { move: last.move.map((v, i) => Math.round((v + d[i]) * 100) / 100) }), { merge: `move:${last.id}` });
      return;
    }
    const [doc] = addFeature(s.doc, { type: "transform", body: bodyId, move: d, rotate: [0, 0, 0], ...along(s, bodyId) });
    commit(doc, { merge: `move-new:${bodyId}` });
  }

  function rotateBody(bodyId, rotate) {
    const s = get();
    const [doc] = addFeature(s.doc, { type: "transform", body: bodyId, move: [0, 0, 0], rotate, ...along(s, bodyId) });
    commit(doc);
  }

  // A move's `with`: the parts that go along with the one moved.
  function along(s, bodyId) {
    const others = companions(s.doc, s.built, bodyId);
    return others.length ? { with: others } : {};
  }

  function copyBody(bodyId) {
    const s = get();
    const b = s.built?.bodies.find((x) => x.id === bodyId);
    const width = b && !b.empty ? b.bbox.max[0] - b.bbox.min[0] : 20;
    const [doc, f] = addFeature(s.doc, { type: "transform", body: bodyId, move: [Math.round(width + 5), 0, 0], rotate: [0, 0, 0], copy: true });
    commit(doc);
    select({ kind: "body", id: f.copy });
  }

  // Copies of a part joined into it: a row, a circle round an axis, or a
  // mirror image. Starts from sizes that fit the part; the panel changes them.
  function patternBody(bodyId, kind = "linear") {
    const s = get();
    const b = s.built?.bodies.find((x) => x.id === bodyId);
    if (!b || b.empty) return toast("That part has nothing to copy yet.");
    const { min, max } = b.bbox;
    const round = (v) => Math.round(v * 100) / 100;
    const base = { type: "pattern", target: bodyId, kind, axis: kind === "circular" ? "z" : "x", count: kind === "circular" ? 6 : 3 };
    const extra = kind === "mirror" ? { at: round(max[0]) } : kind === "circular" ? { angle: 360, centre: [0, 0, round(min[2])] } : { spacing: round(max[0] - min[0] + 5) };
    const [doc, f] = addFeature(s.doc, { ...base, ...extra });
    commit(doc);
    set({ selection: { kind: "feature", id: f.id }, tool: "select" });
    track("Design pattern", { kind });
  }

  // Hollow a part to walls, open on one face: the face picked, else its top.
  function shellBody(bodyId, face = null) {
    const s = get();
    const b = s.built?.bodies.find((x) => x.id === bodyId);
    if (!b || b.empty) return toast("That part has nothing to hollow yet.");
    const { min, max } = b.bbox;
    const span = Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
    const thickness = Math.max(0.4, Math.min(2, Math.round((span / 5) * 10) / 10));
    let open = face?.feature && face.planar ? face : null;
    if (!open) {
      const tops = (b.faces ?? []).filter((x) => x.feature && x.planar && x.n[2] > 0.99);
      open = tops.sort((p, q) => q.centroid[2] - p.centroid[2] || q.area - p.area)[0] ?? null;
    }
    const [doc, f] = addFeature(s.doc, { type: "shell", target: bodyId, thickness, open: open ? [{ feature: open.feature, key: open.key }] : [] });
    commit(doc);
    set({ selection: { kind: "feature", id: f.id }, tool: "select" });
    track("Design shell");
  }

  function setShell(id, patch) {
    const f = findFeature(get().doc, id);
    if (!f || f.type !== "shell") return;
    commit(updateFeature(get().doc, id, { ...f, ...patch }), { merge: `feature:${id}:${Object.keys(patch).join(",")}` });
  }

  // A face of the shelled part clicked: open it, or close it again.
  function toggleShellFace(id, ref) {
    const f = findFeature(get().doc, id);
    if (!f || f.type !== "shell" || !ref?.feature) return;
    const open = f.open ?? [];
    const has = open.some((r) => r.feature === ref.feature && r.key === ref.key);
    const next = has ? open.filter((r) => !(r.feature === ref.feature && r.key === ref.key)) : [...open, { feature: ref.feature, key: ref.key }];
    commit(updateFeature(get().doc, id, { ...f, open: next }));
  }

  function setPattern(id, patch) {
    const s = get();
    const f = findFeature(s.doc, id);
    if (!f || f.type !== "pattern") return;
    let next = { ...f, ...patch };
    // Round an axis means round the bed's upright axis, unless told otherwise.
    if (patch.kind === "circular" && f.kind !== "circular" && !patch.axis) next.axis = "z";
    // A kind it hasn't had yet gets the sizes it needs, from the part.
    const b = s.built?.bodies.find((x) => x.id === f.target);
    if (b && !b.empty) {
      const { min, max } = b.bbox;
      const k = { x: 0, y: 1, z: 2 }[next.axis] ?? 0;
      const round = (v) => Math.round(v * 100) / 100;
      if (next.kind === "linear" && next.spacing === undefined) next.spacing = round(max[k] - min[k] + 5);
      if (next.kind === "circular" && !next.centre) next = { ...next, centre: [0, 0, round(min[2])], angle: next.angle ?? 360 };
      if (next.kind === "mirror" && next.at === undefined) next.at = round(max[k]);
      if (next.kind === "mirror" && patch.axis && patch.at === undefined) next.at = round(max[k]);
    }
    // "Pattern 2" becomes "Mirror 1" and back, unless it was named by hand.
    if (patch.kind && (patch.kind === "mirror") !== (f.kind === "mirror") && /^(Pattern|Mirror) \d+$/.test(f.name ?? "")) {
      next.name = newFeatureName({ ...s.doc, features: s.doc.features.filter((g) => g.id !== id) }, next);
    }
    commit(updateFeature(s.doc, id, next), { merge: `feature:${id}:${Object.keys(patch).join(",")}` });
  }

  // A move worked out from where a body is (its box), made once the bodies
  // built are the design's: two clicks or nudges before a rebuild would
  // otherwise both count from the old place. The latest one asked wins.
  let pendingMove = null;
  function moveFromBox(bodyId, deltaOf) {
    pendingMove = { id: bodyId, deltaOf };
    applyPendingMove();
  }
  function applyPendingMove() {
    const s = get();
    if (!pendingMove || s.builtDoc !== s.doc) return;
    const { id, deltaOf } = pendingMove;
    pendingMove = null;
    const b = s.built?.bodies.find((x) => x.id === id);
    if (!b || b.empty) return;
    moveBody(id, deltaOf(b.bbox));
  }
  store.subscribe((s, prev) => {
    if (s.built !== prev.built) applyPendingMove();
  });

  // Puts a body's middle at `value` along an axis (0 x, 1 y, 2 z).
  function moveBodyTo(bodyId, axis, value) {
    moveFromBox(bodyId, (box) => [0, 1, 2].map((i) => (i === axis ? value - (box.min[i] + box.max[i]) / 2 : 0)));
  }

  // Sets a body down on the bed (its lowest point at z = 0), or in the middle of it.
  function dropToBed(bodyId) {
    moveFromBox(bodyId, (box) => [0, 0, -box.min[2]]);
  }

  function centreOnBed(bodyId) {
    moveFromBox(bodyId, (box) => [-(box.min[0] + box.max[0]) / 2, -(box.min[1] + box.max[1]) / 2, 0]);
  }

  function combine(target, tools, op, keep = false) {
    const s = get();
    if (!target || !tools.length) return;
    const [doc, f] = addFeature(s.doc, { type: "boolean", op, target, tools, keep });
    commit(doc);
    select({ kind: "body", id: target });
    track("Design combine", { op });
    return f;
  }

  // --- features -------------------------------------------------------------------

  function deleteFeature(id, { withDependents = false } = {}) {
    const s = get();
    let doc = s.doc;
    const gone = [id, ...(withDependents ? dependents(doc, id).map((f) => f.id) : [])];
    for (const g of gone) doc = removeFeature(doc, g);
    if (s.extrude && gone.includes(s.extrude.id)) set({ extrude: null });
    commit(doc);
    select(null);
    reconcile();
  }

  function renameFeatureTo(id, name) {
    commit(renameFeature(get().doc, id, name), { merge: `rename:${id}` });
  }

  // Deletes what's selected: curves in a sketch, a body, a feature.
  function deleteSelection() {
    const s = get();
    const sel = s.selection;
    if (!sel) return;
    if (sel.kind === "entities") return deleteEntities(sel.ids);
    if (sel.kind === "constraint") return removeConstraint(sel.id);
    if (sel.kind === "body") return removeBody(sel.id);
    if (sel.kind === "bodies") {
      commit(withoutBodies(s, sel.ids));
      return select(null);
    }
    if (sel.kind === "feature") {
      if (dependents(s.doc, sel.id).length) return set({ confirm: { kind: "delete-feature", id: sel.id } });
      return deleteFeature(sel.id);
    }
  }

  // --- the design -----------------------------------------------------------------

  function rename(name) {
    const s = get();
    commit({ ...s.doc, name: String(name).slice(0, 80) }, { merge: "design-name" });
  }

  function setClearance(value) {
    const s = get();
    const v = Math.min(1, Math.max(0, Number(value)));
    if (!Number.isFinite(v)) return;
    commit({ ...s.doc, clearance: Math.round(v * 100) / 100 }, { merge: "clearance" });
  }

  function load(doc) {
    settle();
    set({ sketch: null, extrude: null, upTo: null, tool: "select", selection: null, hidden: {}, quote: null });
    commit(doc);
    set({ view: get().view + 1, restored: false });
  }

  function newDesign() {
    load(emptyDoc());
    set({ confirm: null });
    track("Design new");
  }

  async function openFile(file) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = readDesignBytes(bytes, file.name);
      load(doc);
      toast(`Opened ${doc.name}.`);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  // A part made elsewhere (STL, 3MF, STEP), as a part of the design.
  async function importModel(file) {
    if (get().importing) return;
    set({ importing: file.name });
    try {
      const { asset, size, name } = await importFile(file);
      const s = get();
      const [withId, assetId] = takeId(s.doc, "a");
      const doc = { ...withId, assets: { ...(withId.assets ?? {}), [assetId]: asset } };
      // Beside what's there already (as a template goes), not inside it.
      const ext = extentOf(liveBodies(s.built));
      const at = ext ? { base: "XY", o: [...besideSpot(ext, size[0], size[1]).map((v) => Math.round(v)), 0] } : { base: "XY" };
      const [next, f] = addFeature(doc, { type: "mesh", asset: assetId, scale: 1, at, mode: "new" });
      commit(next);
      set({ selection: { kind: "feature", id: f.id }, tool: "select", sketch: null, extrude: null, placing: null });
      const across = Math.max(...size);
      const mm = size.map((v) => Math.round(v * 10) / 10).join(" × ");
      toast(across < 12 ? `Imported ${name}, only ${mm} mm. If it was drawn in inches, press "It's in inches" in the panel.` : `Imported ${name}, ${mm} mm.`);
      track("Design import", { kind: file.name.split(".").pop().toLowerCase() });
    } catch (err) {
      toast(err.message || "That file couldn't be imported.", "error");
    } finally {
      set({ importing: null });
    }
  }

  // The meshes and colours to send or save: [{ mesh, name, colour }].
  async function parts() {
    const doc = get().doc;
    const { bodies, issues } = await kernel.meshes(doc);
    return {
      parts: bodies.map((mesh) => {
        const body = doc.bodies[mesh.body ?? mesh.id];
        const name = body?.name ?? mesh.id;
        return mesh.body ? { mesh, name: `${name} paint`, colour: filament(mesh.colour) } : { mesh, name, colour: filament(body?.colour) };
      }),
      issues,
    };
  }

  function download(bytes, name, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function exportAs(format) {
    const doc = get().doc;
    const slug = fileSlug(doc.name);
    try {
      if (format === "json") {
        download(designBytes(doc), `${slug}.json`, "application/json");
      } else {
        const { parts: list } = await parts();
        if (!list.length) return toast("There's nothing to save yet: make a part first.");
        if (format === "stl") download(toStl(list.map((p) => p.mesh), doc.name), `${slug}.stl`, "model/stl");
        else download(to3mf(list, doc), `${slug}.3mf`, "model/3mf");
      }
      track("Design exported", { format });
    } catch (err) {
      toast(`Couldn't make the file: ${err.message}`, "error");
    }
  }

  // Opens the quote panel with the design as a 3MF, its details filled in.
  async function openQuote() {
    const s = get();
    settle();
    if (s.sketch) finishSketch({ extrude: false });
    set({ quote: { status: "making" } });
    try {
      const { parts: list, issues } = await parts();
      if (!list.length) {
        set({ quote: null });
        return toast("Make a part first, then get a quote for it.");
      }
      const doc = get().doc;
      const bytes = to3mf(list, doc);
      const file = new File([bytes], `${fileSlug(doc.name)}.3mf`, { type: "model/3mf" });
      const errors = issues.filter((i) => i.level === "error").length;
      const lines = [summary(doc, liveBodies(get().built), filaments)];
      const st = get();
      const est = designPrice(liveBodies(st.built).filter((b) => !st.hidden[b.id]), { material: st.material });
      if (est) lines.push(`In ${st.material}, the editor's estimate was about ${priceText(est)}.`);
      if (errors) lines.push(`(${errors === 1 ? "One step" : `${errors} steps`} in the design had a problem when it was sent.)`);
      set({ quote: { status: "open", file, details: lines.filter(Boolean).join("\n"), parts: list.map((p) => ({ name: p.name, colour: p.colour })) } });
      track("Design quote opened", { parts: list.length });
    } catch (err) {
      set({ quote: null });
      toast(`Couldn't make the file for the quote: ${err.message}`, "error");
    }
  }

  return {
    store,
    get,
    set,
    filaments,
    filament,
    kernelStatus,
    commit,
    undo,
    redo,
    toast,
    select,
    setTool,
    escape,
    pickBody,
    toggleHidden,
    beginSketch,
    startSketchOn,
    editSketch,
    finishSketch,
    addEntity,
    changeEntity,
    dragSketch,
    pickEdge,
    setEdgeStyle,
    // More edges for a fillet already made: the fillet tool, adding to it.
    addEdgesTo: (id) => {
      setTool("fillet");
      set({ edging: id, selection: { kind: "feature", id } });
    },
    addConstraint,
    setConstraintValue,
    removeConstraint,
    deleteEntities,
    startExtrude,
    startRevolve,
    setRevolve,
    setSketchPlane,
    startLoft,
    startSweep,
    setLoft,
    patternBody,
    setPattern,
    shellBody,
    setShell,
    toggleShellFace,
    setExtrude,
    toggleRegion,
    finishExtrude,
    cancelExtrude,
    beginPlace,
    placingNew,
    placeAt,
    useTemplate,
    companions: (bodyId) => companions(get().doc, get().built, bodyId),
    changeFeature,
    changeParams,
    setColour,
    paintFace,
    importModel,
    renameBody,
    removeBody,
    moveBody,
    moveBodyTo,
    rotateBody,
    copyBody,
    dropToBed,
    centreOnBed,
    combine,
    deleteFeature,
    renameFeature: renameFeatureTo,
    deleteSelection,
    rename,
    setClearance,
    newDesign,
    openFile,
    // A design from somewhere else (the account page): undoable, like a template.
    open(doc, note = `Opened ${doc.name}.`) {
      const had = get().doc.features.length > 0;
      load(doc);
      toast(had ? `${note} Your last design is one Undo away.` : note, "info", had ? 7000 : 3500);
    },
    exportAs,
    openQuote,
    closeQuote: () => set({ quote: null }),
    // Writes the design to the browser now (the page is closing).
    saveNow: () => {
      if (saveTimer) saveNow();
    },
    takeId,
  };
}

export { PRESETS, presetParams, presetMode };
