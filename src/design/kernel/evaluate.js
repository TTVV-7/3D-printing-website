// The feature history, rebuilt into solid bodies. Runs in the kernel worker
// (worker.js) and in Node tests: it takes the Manifold wasm module, so it has
// no idea where it is.
//
// A design (model/doc.js) is a list of features applied in order, each
// changing the set of bodies: a sketch, an extrude of its regions, a box or a
// cylinder, a preset, a move, a boolean, a removal. Rebuilding is cached by
// the history's prefix: change the last feature and only it is redone.
//
// Faces carry ids (solids.js) so the editor can pick them and features can
// stand on them: a sketch or a preset put on a face follows it when the face
// moves (an extrude made taller lifts what's on its top).

import { BASE_PLANES, frameFrom, frameMatrix, frameOnPlane, shiftFrame } from "./frame.js";
import { pickRegions, sketchRegions, entityPolyline } from "./sketch.js";
import { PRESETS, presetMode, presetParams } from "./presets.js";
import { box, cylinder, faceGeometry, labelled, relabelled, sphere } from "./solids.js";
import { DEG, polygonArea } from "./vec.js";
import { cornerSolids, edgeSolid, labelEdge } from "./edges.js";
import { paintLayers } from "./paint.js";
import { readAsset } from "../model/assets.js";
import { revolveRegions } from "./revolve.js";
import { patternCopies } from "./pattern.js";
import { shellSolid } from "./shell.js";
import { loftSolid } from "./loft.js";
import { sketchPath, sweepSolid } from "./sweep.js";

// A face id is the feature's place in the history and a count: room for
// 65535 faces a feature.
const PER_FEATURE = 65536;
const featureOfId = (id) => Math.floor(id / PER_FEATURE) - 1;

// cyrb53: a quick 53-bit string hash, for the cache keys.
function hash(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// The plane a feature stands on: its saved frame, moved onto its face if the
// face is still there and flat. { frame, warning }.
function placement(at, state, find) {
  const base = at?.base && BASE_PLANES[at.base];
  const saved = base ? { ...base, o: at.o ?? base.o } : frameFrom(at?.o ?? [0, 0, 0], at?.n ?? [0, 0, 1], at?.x ?? null);
  if (!at?.ref) return { frame: shiftFrame(saved, at), warning: null };
  const face = find(at.ref);
  if (!face) return { frame: shiftFrame(saved, at), warning: "The face it was on is gone, so it stays where it was." };
  if (!face.planar) return { frame: shiftFrame(saved, at), warning: "The face it was on is no longer flat, so it stays where it was." };
  return { frame: shiftFrame(frameOnPlane(saved, face), at), warning: null };
}

// A grid of a sketch's segments, for finding which curve a point lies on.
function segmentIndex(entities) {
  const segs = [];
  for (const e of entities) {
    const pl = entityPolyline(e);
    if (!pl) continue;
    const n = pl.points.length;
    for (let i = 0; i < (pl.closed ? n : n - 1); i++) segs.push({ a: pl.points[i], b: pl.points[(i + 1) % n], key: e.kind === "rect" ? `${e.id}:${i}` : e.id });
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of segs) for (const p of [s.a, s.b]) {
    x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  }
  const size = Math.max(x1 - x0, y1 - y0, 1e-6) / 48;
  const cells = new Map();
  const cellOf = (x, y) => `${Math.floor((x - x0) / size)},${Math.floor((y - y0) / size)}`;
  for (const s of segs) {
    const cx0 = Math.floor((Math.min(s.a[0], s.b[0]) - x0) / size), cx1 = Math.floor((Math.max(s.a[0], s.b[0]) - x0) / size);
    const cy0 = Math.floor((Math.min(s.a[1], s.b[1]) - y0) / size), cy1 = Math.floor((Math.max(s.a[1], s.b[1]) - y0) / size);
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      const k = `${cx},${cy}`;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(s);
    }
  }
  return (x, y) => {
    let best = null, bestD = Infinity;
    const gx = Math.floor((x - x0) / size), gy = Math.floor((y - y0) / size);
    for (let r = 0; r < 4 && !best; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        for (const s of cells.get(`${gx + dx},${gy + dy}`) ?? []) {
          const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1];
          const l2 = ex * ex + ey * ey;
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.a[0]) * ex + (y - s.a[1]) * ey) / l2)) : 0;
          const d = Math.hypot(s.a[0] + ex * t - x, s.a[1] + ey * t - y);
          if (d < bestD) {
            bestD = d;
            best = s;
          }
        }
      }
    }
    if (!best) for (const s of segs) {
      const d = Math.min(Math.hypot(s.a[0] - x, s.a[1] - y), Math.hypot(s.b[0] - x, s.b[1] - y));
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best?.key ?? "side";
  };
}

// A rotation about X, then Y, then Z (degrees), as a 4x4 column-major matrix
// turning about `pivot` and then moving by `move`.
export function transformMatrix(rotate = [0, 0, 0], move = [0, 0, 0], pivot = [0, 0, 0]) {
  const [ax, ay, az] = rotate.map((v) => (v || 0) * DEG);
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  // R = Rz * Ry * Rx (row-major m[r][c]).
  const R = [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
  const t = [0, 1, 2].map((r) => pivot[r] + (move[r] || 0) - (R[r][0] * pivot[0] + R[r][1] * pivot[1] + R[r][2] * pivot[2]));
  return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, t[0], t[1], t[2], 1];
}

// How far a body reaches behind a frame's plane (along -n), plus a
// millimetre: the depth of a cut right through it from there.
function reachBehind(solid, frame) {
  const { min, max } = solid.boundingBox();
  let lo = 0;
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) {
    lo = Math.min(lo, (x - frame.o[0]) * frame.n[0] + (y - frame.o[1]) * frame.n[1] + (z - frame.o[2]) * frame.n[2]);
  }
  return -lo + 1;
}

// `fonts` (fonts.js) holds the typefaces lettering is set in, loaded before
// a build that needs them.
export function createEvaluator(wasm, { fonts = null } = {}) {
  // The last history built: [{ key, state }], one per feature.
  let chain = [];
  // Face id -> { feature, key }; and per history position, key -> id.
  const faceInfo = new Map();
  const keymaps = [];
  // Faces of a body, measured once per solid.
  const geometry = new WeakMap();

  const facesOf = (solid) => {
    if (!geometry.has(solid)) geometry.set(solid, faceGeometry(solid.getMesh()));
    return geometry.get(solid);
  };

  function freshState() {
    return { bodies: new Map(), sketches: new Map(), issues: [] };
  }

  function clearIds(index) {
    for (let i = index; i < keymaps.length; i++) {
      for (const id of keymaps[i]?.values() ?? []) faceInfo.delete(id);
      keymaps[i] = undefined;
    }
  }

  function idFor(index, featureId, key) {
    let map = keymaps[index];
    if (!map) keymaps[index] = map = new Map();
    if (map.has(key)) return map.get(key);
    const id = (index + 1) * PER_FEATURE + map.size + 1;
    map.set(key, id);
    faceInfo.set(id, { feature: featureId, key });
    return id;
  }

  // The face (feature id, key) in the bodies as they stand: { id, body,
  // planar, n, d, ... } or null.
  function findFace(state, features, ref) {
    const index = features.findIndex((f) => f.id === ref.feature);
    const id = index >= 0 ? keymaps[index]?.get(ref.key) : undefined;
    if (id === undefined) return null;
    for (const [bodyId, solid] of state.bodies) {
      const face = facesOf(solid).get(id);
      if (face) return { ...face, body: bodyId };
    }
    return null;
  }

  // Puts a solid (in the feature's own frame, already placed) into the
  // bodies by mode. Uses up `solid`.
  function apply(state, f, solid, mode) {
    if (mode === "new") {
      state.bodies.set(f.body, solid);
      return;
    }
    const target = state.bodies.get(f.target);
    if (!target) {
      solid.delete();
      throw new Error("The body it works on is gone.");
    }
    const out = mode === "cut" ? target.subtract(solid) : mode === "intersect" ? target.intersect(solid) : target.add(solid);
    solid.delete();
    state.bodies.set(f.target, out);
    if (out.isEmpty()) state.issues.push({ feature: f.id, level: "warning", message: "That leaves the body empty." });
  }

  function placed(solid, frame) {
    const out = solid.transform(frameMatrix(frame));
    solid.delete();
    return out;
  }

  // Imported meshes, decoded once each.
  let assets = {};
  const decoded = new Map();
  function assetMesh(id) {
    const a = assets[id];
    if (!a) throw new Error("The imported model is missing from this design.");
    const key = `${id}:${a.tris}:${a.v.length}:${a.v.slice(0, 48)}`;
    let m = decoded.get(key);
    if (!m) {
      m = readAsset(a);
      // Inside out (a mirrored export): turn it the right way.
      const { positions: p, triangles: tv } = m;
      let vol = 0;
      for (let t = 0; t < tv.length; t += 3) {
        const a0 = 3 * tv[t], b0 = 3 * tv[t + 1], c0 = 3 * tv[t + 2];
        vol += p[a0] * (p[b0 + 1] * p[c0 + 2] - p[b0 + 2] * p[c0 + 1]) - p[a0 + 1] * (p[b0] * p[c0 + 2] - p[b0 + 2] * p[c0]) + p[a0 + 2] * (p[b0] * p[c0 + 1] - p[b0 + 1] * p[c0]);
      }
      if (vol < 0) for (let t = 0; t < tv.length; t += 3) [tv[t + 1], tv[t + 2]] = [tv[t + 2], tv[t + 1]];
      decoded.set(key, m);
      if (decoded.size > 8) decoded.delete(decoded.keys().next().value);
    }
    return m;
  }

  // A typeface for lettering, or a plain reason it isn't there.
  function fontFor(key) {
    const font = fonts?.get(key);
    if (font) return font;
    if (fonts?.failed(key)) throw new Error("The typeface didn't load. Check the connection, then change the text to try again.");
    throw new Error("The typeface is still loading.");
  }

  function evaluateFeature(state, features, index, clearance) {
    const f = features[index];
    const ctx = { wasm, clearance, id: (key) => idFor(index, f.id, key), font: fontFor };
    const find = (ref) => findFace(state, features, ref);
    switch (f.type) {
      case "sketch": {
        const { frame, warning } = placement(f.at, state, find);
        const found = sketchRegions(f.entities ?? []);
        state.sketches.set(f.id, { frame, found });
        if (warning) state.issues.push({ feature: f.id, level: "warning", message: warning });
        return;
      }
      case "extrude": {
        const sk = state.sketches.get(f.sketch);
        if (!sk) throw new Error("Its sketch is gone.");
        const { regions, missing } = pickRegions(sk.found, f.regions);
        if (!regions.length) throw new Error("The sketch has no closed shape to extrude.");
        if (missing.length) state.issues.push({ feature: f.id, level: "warning", message: "Some regions it used are gone; it uses the rest." });
        const sections = regions.map((r) => new wasm.CrossSection([r.outer, ...r.holes]));
        const cs = wasm.CrossSection.union(sections);
        for (const s of sections) s.delete();
        let distance = Number(f.distance) || 0;
        if (f.through && f.mode !== "new") {
          const target = state.bodies.get(f.target);
          if (target) {
            const { min, max } = target.boundingBox();
            let lo = Infinity, hi = -Infinity;
            for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) {
              const s = (x - sk.frame.o[0]) * sk.frame.n[0] + (y - sk.frame.o[1]) * sk.frame.n[1] + (z - sk.frame.o[2]) * sk.frame.n[2];
              lo = Math.min(lo, s);
              hi = Math.max(hi, s);
            }
            distance = distance > 0 ? Math.max(hi, 0) + 1 : Math.min(lo, 0) - 1;
          }
        }
        const h = Math.abs(distance);
        if (h < 1e-4) {
          cs.delete();
          throw new Error("Its distance is zero.");
        }
        const raw = cs.extrude(h);
        cs.delete();
        const z0 = f.symmetric ? -h / 2 : distance < 0 ? -h : 0;
        const shifted = raw.translate([0, 0, z0]);
        raw.delete();
        const sideOf = segmentIndex(sk.found.regions.length ? (features[features.findIndex((g) => g.id === f.sketch)]?.entities ?? []) : []);
        const upIsEnd = f.symmetric || distance >= 0;
        const ids = { end: ctx.id("end"), start: ctx.id("start") };
        const sideIds = new Map();
        const solid = labelled(wasm, shifted, (nx, ny, nz, cx, cy) => {
          if (nz > 0.999) return upIsEnd ? ids.end : ids.start;
          if (nz < -0.999) return upIsEnd ? ids.start : ids.end;
          const key = sideOf(cx, cy);
          if (!sideIds.has(key)) sideIds.set(key, ctx.id(`side:${key}`));
          return sideIds.get(key);
        });
        apply(state, f, placed(solid, sk.frame), f.mode ?? "new");
        return;
      }
      case "revolve": {
        const sk = state.sketches.get(f.sketch);
        if (!sk) throw new Error("Its sketch is gone.");
        const { regions, missing } = pickRegions(sk.found, f.regions);
        if (!regions.length) throw new Error("The sketch has no closed shape to turn.");
        if (missing.length) state.issues.push({ feature: f.id, level: "warning", message: "Some regions it used are gone; it uses the rest." });
        const entities = features.find((g) => g.id === f.sketch)?.entities ?? [];
        const sideOf = segmentIndex(entities);
        const ids = new Map();
        const label = (kind, key) => {
          const k = kind === "side" ? `side:${key}` : kind;
          if (!ids.has(k)) ids.set(k, ctx.id(k));
          return ids.get(k);
        };
        const { solid, warning } = revolveRegions(wasm, labelled, { regions, entities, axis: f.axis, angle: f.angle, sideOf, label });
        if (warning) state.issues.push({ feature: f.id, level: "warning", message: warning });
        apply(state, f, placed(solid, sk.frame), f.mode ?? "new");
        return;
      }
      case "loft": {
        // Through one closed profile from each sketch, in order (loft.js).
        const sections = (f.sections ?? []).map((sec) => {
          const sk = state.sketches.get(sec?.sketch);
          if (!sk) throw new Error("A sketch it lofts through is gone.");
          const { regions } = pickRegions(sk.found, sec.region ? [sec.region] : null);
          const all = regions.length ? regions : pickRegions(sk.found, null).regions;
          if (!all.length) throw new Error("A sketch it lofts through has no closed shape.");
          const r = all.reduce((best, x) => (Math.abs(polygonArea(x.outer)) > Math.abs(polygonArea(best.outer)) ? x : best));
          return { frame: sk.frame, outline: r.outer };
        });
        const solid = loftSolid(wasm, sections, { start: ctx.id("start"), end: ctx.id("end"), side: ctx.id("side") });
        apply(state, f, solid, f.mode ?? "new");
        return;
      }
      case "sweep": {
        // A sketch's closed shape carried along another sketch's curves (sweep.js).
        const prof = state.sketches.get(f.sketch);
        const along = state.sketches.get(f.path);
        if (!prof) throw new Error("The profile's sketch is gone.");
        if (!along) throw new Error("The path's sketch is gone.");
        const { regions } = pickRegions(prof.found, f.region ? [f.region] : null);
        const all = regions.length ? regions : pickRegions(prof.found, null).regions;
        if (!all.length) throw new Error("The profile's sketch has no closed shape.");
        const r = all.reduce((best, x) => (Math.abs(polygonArea(x.outer)) > Math.abs(polygonArea(best.outer)) ? x : best));
        const route = sketchPath(features.find((g) => g.id === f.path)?.entities ?? []);
        if (!route) throw new Error("The path's sketch has no lines or arcs to follow.");
        const solid = sweepSolid(wasm, { frame: prof.frame, outline: r.outer }, { frame: along.frame, ...route }, { start: ctx.id("start"), end: ctx.id("end"), side: ctx.id("side") });
        apply(state, f, solid, f.mode ?? "new");
        return;
      }
      case "pattern": {
        // Copies of a part (in a row, round an axis, or mirrored), joined into it.
        const target = state.bodies.get(f.target);
        if (!target) throw new Error("The part it copies is gone.");
        const copies = patternCopies(f).map((make) => make(target));
        if (!copies.length) return;
        const out = wasm.Manifold.union([target, ...copies]);
        for (const c of copies) c.delete();
        state.bodies.set(f.target, out);
        return;
      }
      case "box":
      case "cylinder":
      case "sphere": {
        const { frame, warning } = placement(f.at, state, find);
        if (warning) state.issues.push({ feature: f.id, level: "warning", message: warning });
        let solid;
        if (f.type === "box") solid = box(ctx, (f.size ?? [20, 20, 20]).map((v) => Math.max(0.01, Number(v) || 0.01)));
        else if (f.type === "cylinder") solid = cylinder(ctx, Math.max(0.01, f.diameter / 2), 0, Math.max(0.01, f.height));
        else solid = sphere(ctx, Math.max(0.01, f.diameter / 2));
        apply(state, f, placed(solid, frame), f.mode ?? "new");
        return;
      }
      case "mesh": {
        const { positions, triangles, faces } = assetMesh(f.asset);
        const ids = new Map();
        const faceID = new Uint32Array(faces.length);
        for (let t = 0; t < faces.length; t++) {
          let id = ids.get(faces[t]);
          if (id === undefined) ids.set(faces[t], (id = ctx.id(`face:${faces[t]}`)));
          faceID[t] = id;
        }
        const mesh = new wasm.Mesh({ numProp: 3, vertProperties: positions, triVerts: triangles, faceID });
        let solid;
        try {
          solid = new wasm.Manifold(mesh);
        } catch {
          // Open seams a hair apart: close them, then try again.
          try {
            solid = new wasm.Manifold(mesh.merge(0.01));
          } catch {
            throw new Error("The imported model isn't a closed solid (it has holes or loose faces), so it can't be joined or cut. Repair it in your CAD program or a mesh fixer and import it again.");
          }
        }
        const k = Number(f.scale) > 0 ? Number(f.scale) : 1;
        if (k !== 1) {
          const scaled = solid.scale([k, k, k]);
          solid.delete();
          solid = scaled;
        }
        const { frame, warning } = placement(f.at, state, find);
        if (warning) state.issues.push({ feature: f.id, level: "warning", message: warning });
        apply(state, f, placed(solid, frame), f.mode ?? "new");
        return;
      }
      case "preset": {
        const def = PRESETS[f.preset];
        if (!def) throw new Error("This preset isn't known.");
        const { frame, warning } = placement(f.at, state, find);
        if (warning) state.issues.push({ feature: f.id, level: "warning", message: warning });
        const params = presetParams(f.preset, f.params);
        const mode = f.mode ?? presetMode(f.preset, params);
        const target = mode === "new" ? null : state.bodies.get(f.target);
        if (mode !== "new" && !target) throw new Error("The body it works on is gone.");
        if (target) ctx.reach = () => reachBehind(target, frame);
        const out = def.build(ctx, params);
        // A preset that makes more than one body (an inlay, a keyring's
        // letters) hands back { solid, parts }: each part is a body of its
        // own, one with `clip` trimmed to the body it's cut into.
        const single = out instanceof wasm.Manifold;
        const extra = single ? {} : { ...(out?.parts ?? {}) };
        for (const part of def.parts?.(params) ?? []) {
          const raw = extra[part.key];
          delete extra[part.key];
          if (!raw) continue;
          let solid = placed(raw, frame);
          if (part.clip && target) {
            const trimmed = solid.intersect(target);
            solid.delete();
            // Its faces its own, by which way they face, not the body's it was trimmed by.
            const ids = { top: ctx.id(`${part.key}-top`), bottom: ctx.id(`${part.key}-bottom`), side: ctx.id(`${part.key}-side`) };
            solid = labelled(wasm, trimmed, (nx, ny, nz) => {
              const along = nx * frame.n[0] + ny * frame.n[1] + nz * frame.n[2];
              return along > 0.999 ? ids.top : along < -0.999 ? ids.bottom : ids.side;
            });
          }
          const bodyId = f.parts?.[part.key];
          if (bodyId) state.bodies.set(bodyId, solid);
          else solid.delete();
        }
        for (const left of Object.values(extra)) left?.delete?.();
        const main = single ? out : out?.solid;
        if (main) apply(state, f, placed(main, frame), mode);
        return;
      }
      case "transform": {
        const solid = state.bodies.get(f.body);
        if (!solid) throw new Error("The body it moves is gone.");
        const { min, max } = solid.boundingBox();
        const pivot = f.pivot ?? [0, 1, 2].map((i) => (min[i] + max[i]) / 2);
        const matrix = transformMatrix(f.rotate, f.move, pivot);
        const moved = solid.transform(matrix);
        // The parts that go along with it (its letters, inlays), about the same pivot.
        if (!f.copy) {
          for (const id of Array.isArray(f.with) ? f.with : []) {
            const other = state.bodies.get(id);
            if (other && id !== f.body) state.bodies.set(id, other.transform(matrix));
          }
        }
        if (f.copy) {
          // A copy's faces are its own: new ids, keyed by what they copy.
          const remap = new Map();
          const copy = relabelled(wasm, moved, (old) => {
            if (!remap.has(old)) {
              const info = faceInfo.get(old);
              remap.set(old, ctx.id(info ? `copy:${info.feature}:${info.key}` : `copy:${old}`));
            }
            return remap.get(old);
          });
          moved.delete();
          state.bodies.set(f.copy, copy);
        } else state.bodies.set(f.body, moved);
        return;
      }
      case "boolean": {
        const target = state.bodies.get(f.target);
        if (!target) throw new Error("The body it works on is gone.");
        const tools = (f.tools ?? []).map((id) => state.bodies.get(id)).filter(Boolean);
        if (!tools.length) throw new Error("The bodies it uses are gone.");
        let out = target;
        for (const t of tools) {
          const next = f.op === "subtract" ? out.subtract(t) : f.op === "intersect" ? out.intersect(t) : out.add(t);
          if (out !== target) out.delete();
          out = next;
        }
        state.bodies.set(f.target, out);
        if (!f.keep) for (const id of f.tools ?? []) if (id !== f.target) state.bodies.delete(id);
        if (out.isEmpty()) state.issues.push({ feature: f.id, level: "warning", message: "That leaves the body empty." });
        return;
      }
      case "remove":
        state.bodies.delete(f.body);
        return;
      case "shell": {
        // Hollowed to walls `thickness` thick, the faces in `open` left open (shell.js).
        const target = state.bodies.get(f.target);
        if (!target) throw new Error("The body it hollows is gone.");
        const open = new Set();
        let lost = 0;
        for (const ref of f.open ?? []) {
          const face = ref && find(ref);
          if (face && face.body === f.target) open.add(face.id);
          else lost++;
        }
        if (lost) state.issues.push({ feature: f.id, level: "warning", message: "A face it left open is gone; that side is closed now." });
        const inside = ctx.id("inside");
        const out = shellSolid(wasm, target, { thickness: f.thickness, open, label: (s) => labelled(wasm, s, () => inside) });
        state.bodies.set(f.target, out);
        return;
      }
      case "edge": {
        // Fillets or chamfers on edges of a body (edges.js). Each edge is
        // measured on the body as it was before any of them, so edges that
        // meet at a corner each run the whole way to it (measured one after
        // another, the second stopped short at the first and left a tab).
        const target = state.bodies.get(f.target);
        if (!target) throw new Error("The body it works on is gone.");
        const size = Number(f.size) || 0;
        let body = target;
        let done = 0;
        const problems = [];
        const made = [];
        // A face that's an earlier fillet's or chamfer's round: its size.
        const reachOf = (id) => {
          const info = faceInfo.get(id);
          if (!info || info.feature === f.id || !/^(fillet|chamfer):/.test(info.key)) return 0;
          const by = features.find((g) => g.id === info.feature);
          return by?.type === "edge" ? (Number(by.size) || 0) * 1.5 : 0;
        };
        (f.edges ?? []).forEach((e, i) => {
          const fa = e?.a && find(e.a), fb = e?.b && find(e.b);
          if (!fa || !fb || fa.body !== f.target || fb.body !== f.target) {
            problems.push("An edge it rounded is gone.");
            return;
          }
          try {
            const edge = edgeSolid(ctx, target, fa, fb, e.at, { style: f.style, size, reachOf });
            const { solid, convex } = edge;
            made.push(edge);
            const piece = labelEdge(ctx, solid, `${f.style === "chamfer" ? "chamfer" : "fillet"}:${i}`);
            const next = convex ? body.subtract(piece) : body.add(piece);
            piece.delete();
            if (body !== target) body.delete();
            body = next;
            done++;
          } catch (err) {
            problems.push(err.message);
          }
        });
        if (f.style !== "chamfer") {
          cornerSolids(ctx, made, size).forEach((corner, i) => {
            const piece = labelEdge(ctx, corner, `fillet:corner:${i}`);
            const next = body.subtract(piece);
            piece.delete();
            if (body !== target) body.delete();
            body = next;
          });
        }
        if (!done && problems.length) throw new Error(problems[0]);
        if (problems.length) state.issues.push({ feature: f.id, level: "warning", message: problems[0] });
        state.bodies.set(f.target, body);
        return;
      }
      default:
        throw new Error(`Unknown feature "${f.type}".`);
    }
  }

  // Rebuilds doc.features (the first `upTo` of them, if given; then `extra`
  // on top, a feature being dragged that isn't saved yet). Returns the state:
  // { bodies: Map id -> Manifold, sketches: Map id -> { frame, found }, issues }.
  // The Manifolds belong to the evaluator: don't delete them.
  function build(doc, { upTo = null, extra = null } = {}) {
    assets = doc.assets ?? {};
    const all = doc.features ?? [];
    const features = upTo === null ? all : all.slice(0, upTo);
    const clearance = Number.isFinite(doc.clearance) ? doc.clearance : 0.2;
    const keys = [];
    let key = `c${clearance}`;
    for (const f of features) keys.push((key = hash(key + JSON.stringify(f))));
    let same = 0;
    while (same < keys.length && same < chain.length && chain[same].key === keys[same]) same++;
    const kept = chain.slice(0, same);
    const dropped = chain.slice(same);
    clearIds(same);
    let state = kept.length ? kept[kept.length - 1].state : freshState();
    for (let i = same; i < features.length; i++) {
      const next = { bodies: new Map(state.bodies), sketches: new Map(state.sketches), issues: [] };
      try {
        evaluateFeature(next, features, i, clearance);
        for (const solid of next.bodies.values()) {
          if (!state.bodies.size || ![...state.bodies.values()].includes(solid)) {
            const status = solid.status();
            if (status !== "NoError") throw new Error(`The kernel couldn't build it (${status}).`);
          }
        }
      } catch (err) {
        // A feature that fails leaves the bodies as they were before it.
        for (const solid of next.bodies.values()) if (![...state.bodies.values()].includes(solid)) safeDelete(solid);
        next.bodies = new Map(state.bodies);
        next.sketches = new Map(state.sketches);
        next.issues = [{ feature: features[i].id, level: "error", message: err?.message ?? String(err) }];
      }
      kept.push({ key: keys[i], state: next });
      state = next;
    }
    chain = kept;
    // Free what only the dropped steps held.
    release(dropped, kept);

    if (!extra) return withIssues(state, kept);
    const preview = { bodies: new Map(state.bodies), sketches: new Map(state.sketches), issues: [] };
    const withExtra = [...features, extra];
    try {
      evaluateFeature(preview, withExtra, features.length, clearance);
    } catch (err) {
      for (const solid of preview.bodies.values()) if (![...state.bodies.values()].includes(solid)) safeDelete(solid);
      preview.bodies = new Map(state.bodies);
      preview.issues = [{ feature: extra.id, level: "error", message: err?.message ?? String(err) }];
    }
    const out = withIssues(preview, kept);
    out.temporary = [...preview.bodies.values()].filter((s) => ![...state.bodies.values()].includes(s));
    return out;
  }

  function withIssues(state, steps) {
    return { ...state, issues: steps.flatMap((s) => s.state.issues).concat(state.issues.filter((i) => !steps.some((s) => s.state === state))) };
  }

  function release(dropped, kept) {
    const live = new Set();
    for (const { state } of kept) for (const s of state.bodies.values()) live.add(s);
    const gone = new Set();
    for (const { state } of dropped) for (const s of state.bodies.values()) if (!live.has(s)) gone.add(s);
    for (const s of gone) safeDelete(s);
  }

  function safeDelete(solid) {
    try {
      solid.delete();
    } catch {
      // Already freed.
    }
  }

  return {
    build,
    wasm,
    faceInfo: (id) => faceInfo.get(id) ?? null,
    featureOfId,
    // Frees a preview's own solids (build's `temporary`).
    discard(list) {
      for (const s of list ?? []) safeDelete(s);
    },
    dispose() {
      release(chain, []);
      chain = [];
    },
  };
}

// --- what the editor gets -----------------------------------------------------

// A body's mesh for display: triangles unindexed (positions, normals smooth
// within a face up to a crease), each triangle's face id, the edges between
// faces as line segments, and its faces' planes.
export function displayMesh(solid, faceInfo, crease = 35) {
  const mesh = solid.getMesh();
  const { numProp, vertProperties: p, triVerts: tv } = mesh;
  const faceID = mesh.faceID ?? new Uint32Array(tv.length / 3);
  const nTri = tv.length / 3;
  const nVert = p.length / numProp;
  const fn = new Float32Array(nTri * 3);
  const area = new Float32Array(nTri);
  for (let t = 0; t < nTri; t++) {
    const a = tv[3 * t] * numProp, b = tv[3 * t + 1] * numProp, c = tv[3 * t + 2] * numProp;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    fn[3 * t] = nx / l; fn[3 * t + 1] = ny / l; fn[3 * t + 2] = nz / l;
    area[t] = l / 2;
  }
  // Triangles round each vertex.
  const count = new Uint32Array(nVert + 1);
  for (let i = 0; i < tv.length; i++) count[tv[i] + 1]++;
  for (let v = 0; v < nVert; v++) count[v + 1] += count[v];
  const around = new Uint32Array(tv.length);
  const fill = count.slice(0, nVert);
  for (let i = 0; i < tv.length; i++) around[fill[tv[i]]++] = (i / 3) | 0;

  const cosCrease = Math.cos((crease * Math.PI) / 180);
  const positions = new Float32Array(nTri * 9);
  const normals = new Float32Array(nTri * 9);
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      const o = 9 * t + 3 * k;
      positions[o] = p[v * numProp];
      positions[o + 1] = p[v * numProp + 1];
      positions[o + 2] = p[v * numProp + 2];
      let sx = 0, sy = 0, sz = 0;
      for (let j = count[v]; j < count[v + 1]; j++) {
        const u = around[j];
        if (faceID[u] !== faceID[t]) continue;
        const d = fn[3 * u] * fn[3 * t] + fn[3 * u + 1] * fn[3 * t + 1] + fn[3 * u + 2] * fn[3 * t + 2];
        if (d < cosCrease) continue;
        sx += fn[3 * u] * area[u]; sy += fn[3 * u + 1] * area[u]; sz += fn[3 * u + 2] * area[u];
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      normals[o] = sx / l;
      normals[o + 1] = sy / l;
      normals[o + 2] = sz / l;
    }
  }

  // Edges: where two faces meet at an angle, and any open edge.
  const seen = new Map();
  const edges = [];
  // The two faces each edge segment is between, for picking an edge to round.
  const edgeFaces = [];
  const cos1 = Math.cos(Math.PI / 180);
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const a = tv[3 * t + k], b = tv[3 * t + ((k + 1) % 3)];
      const key = a < b ? a * nVert + b : b * nVert + a;
      const other = seen.get(key);
      if (other === undefined) {
        seen.set(key, t);
        continue;
      }
      seen.delete(key);
      if (faceID[other] === faceID[t]) continue;
      const d = fn[3 * other] * fn[3 * t] + fn[3 * other + 1] * fn[3 * t + 1] + fn[3 * other + 2] * fn[3 * t + 2];
      if (d > cos1) continue;
      edges.push(p[a * numProp], p[a * numProp + 1], p[a * numProp + 2], p[b * numProp], p[b * numProp + 1], p[b * numProp + 2]);
      edgeFaces.push(faceID[other], faceID[t]);
    }
  }

  const faces = [];
  for (const g of faceGeometry(mesh).values()) {
    const info = faceInfo(g.id);
    faces.push({ id: g.id, feature: info?.feature ?? null, key: info?.key ?? null, planar: g.planar, n: g.n, d: g.d, centroid: g.centroid, area: g.area });
  }
  const { min, max } = solid.boundingBox();
  return {
    positions,
    normals,
    triFace: Uint32Array.from(faceID),
    edges: new Float32Array(edges),
    edgeFaces: Uint32Array.from(edgeFaces),
    faces,
    volume: solid.volume(),
    area: solid.surfaceArea(),
    bbox: { min: [...min], max: [...max] },
    triangles: nTri,
  };
}

// What the editor needs of a build: each body's display mesh, each sketch's
// plane and regions, and the issues.
export function buildResult(evaluator, state) {
  const bodies = [];
  for (const [id, solid] of state.bodies) {
    if (solid.isEmpty()) {
      bodies.push({ id, empty: true });
      continue;
    }
    bodies.push({ id, ...displayMesh(solid, evaluator.faceInfo) });
  }
  const sketches = [];
  for (const [id, { frame, found }] of state.sketches) {
    sketches.push({
      id,
      frame,
      regions: found.regions.map((r) => ({ key: r.key, outer: r.outer, holes: r.holes, tris: r.tris, area: r.area, solid: r.solid, point: r.point })),
      open: found.open,
    });
  }
  return { bodies, sketches, issues: state.issues };
}

// Each body's closed mesh, for STL and 3MF: [{ id, vertices, triangles,
// volume, bbox }], vertices [x, y, z, ...] shared by the triangles.
// Plain meshes of a build's bodies, for STL and 3MF. With `doc` and
// `faceInfo`, a body's painted faces come out as meshes of their own:
// { id: "b1~paint~0", body: "b1", colour } after the body they're cut from.
export function meshesOf(state, { doc = null, faceInfo = null, wasm = null } = {}) {
  const bodies = [];
  const push = (id, solid, extra = {}) => {
    const mesh = solid.getMesh();
    const { numProp, vertProperties: p, triVerts } = mesh;
    const count = p.length / numProp;
    const vertices = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) {
      vertices[3 * v] = p[v * numProp];
      vertices[3 * v + 1] = p[v * numProp + 1];
      vertices[3 * v + 2] = p[v * numProp + 2];
    }
    const { min, max } = solid.boundingBox();
    bodies.push({ id, ...extra, vertices, triangles: Uint32Array.from(triVerts), volume: solid.volume(), bbox: { min: [...min], max: [...max] } });
  };
  for (const [id, solid] of state.bodies) {
    if (solid.isEmpty()) continue;
    const paint = doc?.bodies?.[id]?.paint;
    if (!Array.isArray(paint) || !paint.length || !faceInfo || !wasm) {
      push(id, solid);
      continue;
    }
    const { rest, layers } = paintLayers(wasm, solid, paint, faceInfo);
    if (!rest.isEmpty()) push(id, rest);
    layers.forEach((l, i) => {
      push(`${id}~paint~${i}`, l.solid, { body: id, colour: l.colour });
      l.solid.delete();
    });
    if (rest !== solid) rest.delete();
  }
  return bodies;
}
