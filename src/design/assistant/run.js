// Carries out the assistant's tool calls (tools.js) on the editor, the same
// way the editor's own buttons do: each change is a feature in the history,
// built by the kernel, editable and undoable by hand. Every result is plain
// JSON for the model: what was made, its size, and any problem.

import { addEntities, addFeature, colourAllowed, findFeature, madeBodies, setBody, updateFeature, withBody } from "../model/doc.js";
import { PRESETS, presetMode, presetParams } from "../kernel/presets.js";
import { BASE_PLANES, frameFrom, toLocal } from "../kernel/frame.js";
import { liveBodies } from "../state/editor.js";

const r1 = (v) => Math.round(v * 10) / 10;
const r3 = (v) => Math.round(v * 1000) / 1000;
const vec = (v, round = r1) => v.map((x) => round(x) + 0);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const isVec = (v, n) => Array.isArray(v) && v.length === n && v.every(isNum);

class ToolError extends Error {}
const fail = (message) => {
  throw new ToolError(message);
};

// Waits until the kernel has built the design as it stands now.
export function whenBuilt(editor, ms = 20000) {
  return new Promise((resolve, reject) => {
    const done = (s) => s.kernel === "ready" && s.builtDoc === s.doc && !s.building;
    if (done(editor.get())) return resolve(editor.get().built);
    if (editor.get().kernel === "failed") return reject(new ToolError("The geometry engine isn't running in this browser."));
    const timer = setTimeout(() => {
      off();
      reject(new ToolError("The design took too long to rebuild."));
    }, ms);
    const off = editor.store.subscribe((s) => {
      if (s.kernel === "failed") {
        clearTimeout(timer);
        off();
        return reject(new ToolError("The geometry engine stopped."));
      }
      if (!done(s)) return;
      clearTimeout(timer);
      off();
      resolve(s.built);
    });
  });
}

// --- reading the design ----------------------------------------------------------

const handleOf = (face) => `${face.feature}:${face.key}`;

// A face by its handle ("f2:top"), on the bodies built now: { body, face }.
function findFace(built, handle) {
  if (typeof handle !== "string") return null;
  const at = handle.indexOf(":");
  if (at < 1) return null;
  const feature = handle.slice(0, at), key = handle.slice(at + 1);
  for (const b of liveBodies(built)) {
    const face = b.faces?.find((f) => f.feature === feature && f.key === key && f.planar);
    if (face) return { body: b.id, face };
  }
  return null;
}

function faceFrame(face) {
  return frameFrom(face.centroid, face.n);
}

function bodyInfo(doc, b, { faces = true } = {}) {
  const size = b.bbox.max.map((v, i) => v - b.bbox.min[i]);
  const info = {
    id: b.id,
    name: doc.bodies[b.id]?.name ?? b.id,
    colour: doc.bodies[b.id]?.colour ?? "white",
    size: vec(size),
    min: vec(b.bbox.min),
    max: vec(b.bbox.max),
    volume_cm3: r1(b.volume / 1000),
  };
  if (faces) {
    const seen = new Set();
    info.faces = (b.faces ?? [])
      .filter((f) => f.planar && f.feature)
      .sort((x, y) => y.area - x.area)
      .filter((f) => !seen.has(handleOf(f)) && seen.add(handleOf(f)))
      .slice(0, 8)
      .map((f) => {
        const fr = faceFrame(f);
        return { face: handleOf(f), centre: vec(f.centroid), normal: vec(f.n, r3), u: vec(fr.x, r3), v: vec(fr.y, r3), area_mm2: Math.round(f.area) };
      });
  }
  return info;
}

const FEATURE_KEYS = ["id", "name", "type", "preset", "mode", "body", "target", "size", "diameter", "height", "distance", "through", "symmetric", "sketch", "op", "tools", "move", "rotate", "copy", "parts"];

function featureInfo(f) {
  const out = {};
  for (const k of FEATURE_KEYS) if (f[k] !== undefined && f[k] !== null) out[k] = f[k];
  if (f.type === "preset") out.params = presetParams(f.preset, f.params);
  if (f.type === "sketch") {
    out.on = f.at?.base ? `${f.at.base} plane` : f.at?.ref ? `face ${f.at.ref.feature}:${f.at.ref.key}` : "a plane";
    out.shapes = (f.entities ?? []).map(({ id, ...e }) => e);
  }
  return out;
}

export function describeDesign(editor) {
  const s = editor.get();
  const doc = s.doc;
  const built = s.built;
  return {
    name: doc.name,
    clearance_mm: doc.clearance,
    bodies: liveBodies(built).map((b) => bodyInfo(doc, b)),
    features: doc.features.map(featureInfo),
    problems: (built?.issues ?? []).map((i) => ({ feature: i.feature, level: i.level, message: i.message })),
    colours_in_use: [...new Set(liveBodies(built).map((b) => doc.bodies[b.id]?.colour ?? "white"))],
  };
}

// What a change did: the feature, the bodies it made or touched, any problem.
function report(editor, featureIds, bodyIds) {
  const s = editor.get();
  const ids = new Set(bodyIds.filter(Boolean));
  const bodies = liveBodies(s.built).filter((b) => ids.has(b.id)).map((b) => bodyInfo(s.doc, b));
  const gone = [...ids].filter((id) => !bodies.some((b) => b.id === id));
  const problems = (s.built?.issues ?? []).filter((i) => featureIds.includes(i.feature)).map((i) => `${i.level}: ${i.message}`);
  const out = { ok: !problems.some((p) => p.startsWith("error")), features: featureIds, bodies };
  if (gone.length) out.empty_or_removed = gone;
  if (problems.length) out.problems = problems;
  return out;
}

// --- making changes --------------------------------------------------------------

// Puts away any half-done drawing or placing before the assistant works.
function settle(editor) {
  const s = editor.get();
  if (s.sketch) editor.finishSketch({ extrude: false });
  if (editor.get().extrude) editor.finishExtrude();
  if (editor.get().placing || editor.get().tool !== "select") editor.set({ placing: null, tool: "select", library: false });
}

function needBody(doc, id, what = "body") {
  if (!id) fail(`Say which ${what}.`);
  if (!doc.bodies[id]) fail(`There's no body ${id}.`);
  return id;
}

function entity(shape) {
  const { kind } = shape ?? {};
  if (kind === "rect") {
    if (!isVec(shape.a, 2) || !isVec(shape.b, 2)) fail("A rect needs corners a and b.");
    if (shape.a[0] === shape.b[0] || shape.a[1] === shape.b[1]) fail("A rect needs width and height.");
    return { kind, a: shape.a, b: shape.b };
  }
  if (kind === "circle") {
    if (!isVec(shape.c, 2) || !isNum(shape.r) || shape.r <= 0) fail("A circle needs a centre c and radius r.");
    return { kind, c: shape.c, r: shape.r };
  }
  if (kind === "polygon") {
    if (!isVec(shape.c, 2) || !isNum(shape.r) || shape.r <= 0) fail("A polygon needs a centre c and radius r.");
    return { kind, c: shape.c, r: shape.r, sides: Math.round(shape.sides ?? 6), rot: shape.rot ?? 0 };
  }
  if (kind === "line") {
    if (!isVec(shape.a, 2) || !isVec(shape.b, 2)) fail("A line needs a and b.");
    return { kind, a: shape.a, b: shape.b };
  }
  if (kind === "arc") {
    if (!isVec(shape.a, 2) || !isVec(shape.b, 2) || !isVec(shape.m, 2)) fail("An arc needs a, b and m.");
    return { kind, a: shape.a, b: shape.b, m: shape.m };
  }
  return fail(`Unknown shape kind ${kind}.`);
}

// Where a feature stands: on a face (by handle) or a base plane / the bed.
// { at, body } with `body` the face's body, if any.
function placeOn(built, { face, position, plane, offset }) {
  if (face) {
    const found = findFace(built, face);
    if (!found) fail(`There's no flat face ${face} now; call get_design for the current handles.`);
    const fr = faceFrame(found.face);
    let o = found.face.centroid;
    if (position) {
      if (!isVec(position, 3)) fail("position is [x, y, z].");
      const local = toLocal(fr, position);
      if (Math.abs(local[2]) > 0.5) fail(`position is ${r1(local[2])} mm off face ${face}; give a point on it.`);
      o = position.map((v, i) => v - fr.n[i] * local[2]);
    }
    const ref = { feature: found.face.feature, key: found.face.key };
    return { at: { o: vec(o, r3), n: fr.n, x: fr.x, ref }, body: found.body };
  }
  if (plane) {
    const base = BASE_PLANES[plane];
    if (!base) fail(`Unknown plane ${plane}.`);
    const d = isNum(offset) ? offset : 0;
    return { at: { base: plane, o: base.n.map((v) => r3(v * d) + 0) }, body: null };
  }
  const p = position ?? [0, 0, 0];
  if (!isVec(p, 3)) fail("position is [x, y, z].");
  return { at: { o: p, n: [0, 0, 1], x: [1, 0, 0] }, body: null };
}

async function commit(editor, doc, featureIds, bodyIds) {
  editor.commit(doc);
  await whenBuilt(editor);
  return report(editor, featureIds, bodyIds);
}

const TOOL_FNS = {
  get_design: async (editor) => describeDesign(editor),

  async add_shape(editor, input) {
    const s = editor.get();
    const { at, body } = placeOn(s.built, { face: input.face, position: input.position });
    let feature;
    if (input.shape === "box") {
      const size = input.size ?? [20, 20, 20];
      if (!isVec(size, 3) || size.some((v) => v <= 0)) fail("A box needs size [x, y, z], all above 0.");
      feature = { type: "box", size };
    } else if (input.shape === "cylinder") {
      if (!(input.diameter > 0) || !(input.height > 0)) fail("A cylinder needs diameter and height.");
      feature = { type: "cylinder", diameter: input.diameter, height: input.height };
    } else if (input.shape === "sphere") {
      if (!(input.diameter > 0)) fail("A sphere needs a diameter.");
      feature = { type: "sphere", diameter: input.diameter };
    } else fail("shape is box, cylinder or sphere.");
    const mode = input.mode ?? "new";
    const target = mode === "new" ? null : needBody(s.doc, input.target ?? body, "target body");
    const [doc, f] = addFeature(s.doc, { ...feature, at, mode, ...(target ? { target } : {}), ...(input.name ? { name: String(input.name).slice(0, 60) } : {}) });
    return commit(editor, doc, [f.id], [...madeBodies(f), target]);
  },

  async sketch_extrude(editor, input) {
    const s = editor.get();
    if (!input.face && !input.plane) fail("Give a plane or a face to draw on.");
    if (!Array.isArray(input.shapes) || !input.shapes.length) fail("Give at least one shape.");
    if (!isNum(input.distance) || (input.distance === 0 && !input.through)) fail("Give a distance (not 0).");
    const entities = input.shapes.map(entity);
    const { at, body } = placeOn(s.built, { face: input.face, plane: input.plane, offset: input.offset });
    let [doc, sk] = addFeature(s.doc, { type: "sketch", at, entities: [], ...(input.name ? { name: `${String(input.name).slice(0, 50)} sketch` } : {}) });
    [doc] = addEntities(doc, sk.id, entities);
    editor.commit(doc);
    const built = await whenBuilt(editor);
    const found = built?.sketches?.find((k) => k.id === sk.id);
    if (!found?.regions?.length) {
      const open = found?.open?.length ? " Some curves don't close up." : "";
      return { ok: false, features: [sk.id], problems: [`The sketch has no closed shape to extrude.${open} Fix it with edit_feature (shapes) or delete it.`] };
    }
    const regions = input.regions === "all" ? found.regions.map((r) => r.key) : null;
    const mode = input.mode ?? (body ? (input.distance < 0 ? "cut" : "join") : "new");
    const target = mode === "new" ? null : needBody(editor.get().doc, input.target ?? body, "target body");
    const [next, ex] = addFeature(editor.get().doc, {
      type: "extrude", sketch: sk.id, regions, distance: input.distance, symmetric: Boolean(input.symmetric), through: Boolean(input.through), mode, target,
      ...(input.name ? { name: String(input.name).slice(0, 60) } : {}),
    });
    const out = await commit(editor, next, [sk.id, ex.id], [...madeBodies(ex), target]);
    out.regions_extruded = regions ? regions.length : found.regions.filter((r) => r.solid).length;
    return out;
  },

  async add_preset(editor, input) {
    const s = editor.get();
    const def = PRESETS[input.preset];
    if (!def) fail(`Unknown preset ${input.preset}.`);
    const params = { ...(input.params && typeof input.params === "object" ? input.params : {}) };
    for (const k of Object.keys(params)) if (!(def.params ?? []).some((p) => p.key === k)) delete params[k];
    const onBed = !input.face && def.onBed;
    const full = presetParams(input.preset, { ...params, ...(onBed ? def.onBed : {}) });
    const mode = presetMode(input.preset, full);
    if (mode !== "new" && !input.face) fail(`${def.name} with these params cuts or joins a part: give the face to put it on.`);
    const { at, body } = placeOn(s.built, { face: input.face, position: input.position });
    const [doc, f] = addFeature(s.doc, {
      type: "preset", preset: input.preset, params: { ...params, ...(onBed ? def.onBed : {}) }, at,
      ...(mode === "new" ? {} : { target: body }),
      ...(input.name ? { name: String(input.name).slice(0, 60) } : {}),
    });
    return commit(editor, doc, [f.id], [...madeBodies(f), mode === "new" ? null : body]);
  },

  async edit_feature(editor, input) {
    const s = editor.get();
    const f = findFeature(s.doc, input.feature);
    if (!f) fail(`There's no feature ${input.feature}.`);
    let doc = s.doc;
    let next = { ...f };
    if (input.name) next.name = String(input.name).slice(0, 60);
    if (f.type === "preset" && input.params) {
      next.params = { ...f.params, ...input.params };
      const mode = presetMode(f.preset, presetParams(f.preset, next.params));
      if (mode === "new") [doc, next] = withBody(doc, next);
      else if (!next.target) fail("That change makes it cut or join a part; delete it and add it again on a face.");
    }
    if (f.type === "box" && input.size) {
      if (!isVec(input.size, 3) || input.size.some((v) => v <= 0)) fail("size is [x, y, z], all above 0.");
      next.size = input.size;
    }
    if (["cylinder", "sphere"].includes(f.type) && isNum(input.diameter)) next.diameter = input.diameter;
    if (f.type === "cylinder" && isNum(input.height)) next.height = input.height;
    if (f.type === "extrude") {
      for (const k of ["distance", "through", "symmetric"]) if (input[k] !== undefined) next[k] = input[k];
      if (input.mode) {
        next.mode = input.mode;
        if (input.mode === "new") [doc, next] = withBody(doc, next);
        else if (!next.target) fail("Say which body to join or cut: add it again with a target.");
      }
    }
    if (f.type === "sketch" && input.shapes) {
      const entities = input.shapes.map(entity);
      doc = updateFeature(doc, f.id, { entities: [] });
      [doc] = addEntities(doc, f.id, entities);
      next = { ...findFeature(doc, f.id), ...(input.name ? { name: next.name } : {}) };
    }
    doc = updateFeature(doc, f.id, next);
    const users = f.type === "sketch" ? doc.features.filter((g) => g.sketch === f.id).map((g) => g.id) : [];
    return commit(editor, doc, [f.id, ...users], [...madeBodies(next), next.target, ...users.flatMap((id) => madeBodies(findFeature(doc, id)))]);
  },

  async move_body(editor, input) {
    const s = editor.get();
    needBody(s.doc, input.body);
    let id = input.body;
    if (input.copy) {
      const [doc, f] = addFeature(s.doc, { type: "transform", body: id, move: [0, 0, 0], rotate: [0, 0, 0], copy: true });
      editor.commit(doc);
      id = f.copy;
      await whenBuilt(editor);
    }
    const others = editor.companions(id);
    const rotate = isVec(input.rotate, 3) ? input.rotate : [0, 0, 0];
    const move = isVec(input.move, 3) ? input.move : [0, 0, 0];
    if (rotate.some(Boolean) || move.some(Boolean)) {
      const [doc] = addFeature(editor.get().doc, { type: "transform", body: id, move, rotate, ...(others.length ? { with: others } : {}) });
      editor.commit(doc);
      await whenBuilt(editor);
    }
    for (const [flag, fn] of [["drop_to_bed", (box) => [0, 0, -box.min[2]]], ["centre_on_bed", (box) => [-(box.min[0] + box.max[0]) / 2, -(box.min[1] + box.max[1]) / 2, 0]]]) {
      if (!input[flag]) continue;
      const b = liveBodies(editor.get().built).find((x) => x.id === id);
      if (!b) break;
      const d = fn(b.bbox).map((v) => Math.round(v * 100) / 100 + 0);
      if (d.every((v) => v === 0)) continue;
      const [doc] = addFeature(editor.get().doc, { type: "transform", body: id, move: d, rotate: [0, 0, 0], ...(others.length ? { with: others } : {}) });
      editor.commit(doc);
      await whenBuilt(editor);
    }
    const last = editor.get().doc.features.slice(-1)[0];
    return report(editor, last ? [last.id] : [], [id]);
  },

  async combine(editor, input) {
    const s = editor.get();
    needBody(s.doc, input.target, "target body");
    const tools = (input.tools ?? []).filter((t) => t !== input.target);
    for (const t of tools) needBody(s.doc, t);
    if (!tools.length) fail("Give the bodies to combine with the target.");
    if (!["join", "cut", "intersect"].includes(input.op)) fail("op is join, cut or intersect.");
    // The kernel calls a cut "subtract".
    const op = input.op === "cut" ? "subtract" : input.op;
    const [doc, f] = addFeature(s.doc, { type: "boolean", op, target: input.target, tools, keep: Boolean(input.keep) });
    return commit(editor, doc, [f.id], [input.target, ...(input.keep ? tools : [])]);
  },

  async set_colour(editor, input) {
    const s = editor.get();
    needBody(s.doc, input.body);
    if (!editor.filaments.some((f) => f.key === input.colour)) fail(`Colours are: ${editor.filaments.map((f) => f.key).join(", ")}.`);
    const live = liveBodies(s.built).map((b) => b.id);
    if (!colourAllowed(s.doc, input.body, input.colour, live.includes(input.body) ? live : [...live, input.body])) {
      fail("That would make five colours; the printer holds four. Reuse a colour already in the design.");
    }
    return commit(editor, setBody(s.doc, input.body, { colour: input.colour }), [], [input.body]);
  },

  async delete(editor, input) {
    if (input.feature) {
      if (!findFeature(editor.get().doc, input.feature)) fail(`There's no feature ${input.feature}.`);
      editor.deleteFeature(input.feature, { withDependents: true });
    } else if (input.body) {
      needBody(editor.get().doc, input.body);
      editor.removeBody(input.body);
    } else fail("Give a feature or a body.");
    await whenBuilt(editor);
    return { ok: true, bodies_now: liveBodies(editor.get().built).map((b) => b.id) };
  },

  async use_template(editor, input) {
    const before = new Set(Object.keys(editor.get().doc.bodies));
    editor.useTemplate(input.template);
    await whenBuilt(editor);
    const doc = editor.get().doc;
    const made = Object.keys(doc.bodies).filter((b) => !before.has(b));
    return report(editor, doc.features.filter((f) => madeBodies(f).some((b) => made.includes(b))).map((f) => f.id), made);
  },

  async rename(editor, input) {
    if (input.body) {
      needBody(editor.get().doc, input.body);
      editor.renameBody(input.body, input.name);
    } else editor.rename(input.name);
    return { ok: true };
  },
};

// Runs one tool call: { content (JSON text), is_error }.
export async function runTool(editor, name, input) {
  const fn = TOOL_FNS[name];
  if (!fn) return { content: `There's no tool ${name}.`, is_error: true };
  try {
    if (name !== "get_design") settle(editor);
    await whenBuilt(editor);
    const out = await fn(editor, input ?? {});
    return { content: JSON.stringify(out), is_error: false };
  } catch (err) {
    if (err instanceof ToolError) return { content: err.message, is_error: true };
    return { content: `It went wrong: ${err?.message ?? err}`, is_error: true };
  }
}

export const TOOL_NAMES = Object.keys(TOOL_FNS);
