// Sketches: what's drawn on a plane, and the closed regions it makes, as
// Shapr3D and Fusion find them. Plain numbers in the sketch's own [u, v]
// millimetres (frame.js puts them on the bed); no wasm, so the editor can show
// regions filling in while you draw, and the kernel worker (evaluate.js)
// extrudes the same regions.
//
// An entity is one of:
//   { id, kind: 'line', a: [u, v], b: [u, v] }
//   { id, kind: 'rect', a, b }                 two opposite corners, sides along u and v
//   { id, kind: 'circle', c, r }
//   { id, kind: 'arc', a, b, m }               from a to b through m (a three-point arc)
//   { id, kind: 'polygon', c, r, sides, rot }  regular, r to the corners, rot degrees
//
// Regions come from every curve at once (a planar arrangement): two circles
// that overlap make three regions, a line across a rectangle makes two, a
// circle inside a rectangle makes a plate with a hole and a disc. Each region
// has a key made from the curves round it and which side of each it's on, so a
// region picked for an extrude is still found after the sketch is edited.

import { ShapeUtils } from "three";
import { pointInPolygon, polygonArea, segmentsFor } from "./vec.js";

export const ENTITY_KINDS = ["line", "rect", "circle", "arc", "polygon"];
export const ENTITY_NAMES = { line: "Line", rect: "Rectangle", circle: "Circle", arc: "Arc", polygon: "Polygon" };

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// The circle through three points (AutoCAD's three-point ARC, as World
// Drive's markup-design.js has it): from `a` through `m` to `b`.
// { centre, radius, start, sweep } (radians, sweep signed: + anticlockwise),
// or null for three points in a line.
export function arcThrough(a, m, b) {
  const d = 2 * (a[0] * (m[1] - b[1]) + m[0] * (b[1] - a[1]) + b[0] * (a[1] - m[1]));
  const span = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(m[0] - a[0], m[1] - a[1]));
  const near = Math.min(Math.hypot(m[0] - a[0], m[1] - a[1]), Math.hypot(b[0] - m[0], b[1] - m[1]), Math.hypot(b[0] - a[0], b[1] - a[1]));
  if (near < 1e-6 || Math.abs(d) < 1e-3 * span * span) return null;
  const sq = (p) => p[0] * p[0] + p[1] * p[1];
  const cx = (sq(a) * (m[1] - b[1]) + sq(m) * (b[1] - a[1]) + sq(b) * (a[1] - m[1])) / d;
  const cy = (sq(a) * (b[0] - m[0]) + sq(m) * (a[0] - b[0]) + sq(b) * (m[0] - a[0])) / d;
  const angle = (p) => Math.atan2(p[1] - cy, p[0] - cx);
  const turn = (v) => ((v % TAU) + TAU) % TAU;
  const start = angle(a);
  const toEnd = turn(angle(b) - start);
  // Anticlockwise from a to b if m is on the way; else clockwise.
  const sweep = turn(angle(m) - start) < toEnd ? toEnd : toEnd - TAU;
  return { centre: [cx, cy], radius: Math.hypot(a[0] - cx, a[1] - cy), start, sweep };
}

// A rectangle's corners, anticlockwise, from two opposite ones.
export function rectCorners(a, b) {
  const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

export function polygonCorners({ c, r, sides = 6, rot = 0 }) {
  const n = Math.max(3, Math.min(64, Math.round(sides)));
  return Array.from({ length: n }, (_, i) => {
    const t = rot * DEG + (TAU * i) / n;
    return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)];
  });
}

// An entity as straight segments: { points, closed, curved }. Null if it's
// degenerate (no length, no radius).
export function entityPolyline(e) {
  switch (e.kind) {
    case "line":
      if (Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) < 1e-9) return null;
      return { points: [e.a, e.b], closed: false, curved: false };
    case "rect": {
      if (Math.abs(e.b[0] - e.a[0]) < 1e-9 || Math.abs(e.b[1] - e.a[1]) < 1e-9) return null;
      return { points: rectCorners(e.a, e.b), closed: true, curved: false };
    }
    case "circle": {
      if (!(e.r > 1e-6)) return null;
      const n = segmentsFor(e.r);
      const points = Array.from({ length: n }, (_, i) => [e.c[0] + e.r * Math.cos((TAU * i) / n), e.c[1] + e.r * Math.sin((TAU * i) / n)]);
      return { points, closed: true, curved: true };
    }
    case "arc": {
      const arc = arcThrough(e.a, e.m, e.b);
      if (!arc) return Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) < 1e-9 ? null : { points: [e.a, e.b], closed: false, curved: false };
      const n = Math.max(4, Math.ceil((segmentsFor(arc.radius) * Math.abs(arc.sweep)) / TAU));
      const points = [e.a];
      for (let i = 1; i < n; i++) {
        const t = arc.start + (arc.sweep * i) / n;
        points.push([arc.centre[0] + arc.radius * Math.cos(t), arc.centre[1] + arc.radius * Math.sin(t)]);
      }
      points.push(e.b);
      return { points, closed: false, curved: true, arc };
    }
    case "polygon":
      if (!(e.r > 1e-6)) return null;
      return { points: polygonCorners(e), closed: true, curved: false };
    default:
      return null;
  }
}

// The middle point of an entity, for its label and for picking.
export function entityCentre(e) {
  if (e.kind === "line") return [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
  if (e.kind === "rect") return [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
  if (e.kind === "circle" || e.kind === "polygon") return e.c;
  if (e.kind === "arc") return e.m;
  return [0, 0];
}

// --- the arrangement ------------------------------------------------------

// Every region the sketch's curves close off:
//   regions: [{ key, outer: [[u, v], ...] anticlockwise, holes: [[[u, v], ...]] clockwise,
//               area, point (a point inside), tris: [[i, j, k], ...] into [outer, ...holes]
//               flattened, solid (picked by default: not a hole in another region),
//               entities: ids round it }]
//   open: ids of entities that close nothing (a line on its own)
export function sketchRegions(entities) {
  const segs = [];
  let extent = 1;
  const polylines = new Map();
  for (const e of entities) {
    const pl = entityPolyline(e);
    if (!pl) continue;
    polylines.set(e.id, pl);
    const pts = pl.points;
    const count = pl.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < count; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-12) continue;
      segs.push({ a, b, entity: e.id });
      extent = Math.max(extent, Math.abs(a[0]), Math.abs(a[1]));
    }
  }
  const tol = 1e-7 * extent * 10;

  // Points closer than tol are one point.
  const cell = tol * 4;
  const grid = new Map();
  const verts = [];
  const vertexAt = (p) => {
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const list = grid.get(`${gx + dx},${gy + dy}`);
      if (!list) continue;
      for (const id of list) if (Math.hypot(verts[id][0] - p[0], verts[id][1] - p[1]) <= tol) return id;
    }
    const id = verts.length;
    verts.push([p[0], p[1]]);
    const k = `${gx},${gy}`;
    if (grid.has(k)) grid.get(k).push(id);
    else grid.set(k, [id]);
    return id;
  };

  // Where each segment is cut: [t, vertex] along it, its ends included.
  const cuts = segs.map((s) => [[0, vertexAt(s.a)], [1, vertexAt(s.b)]]);
  const boxes = segs.map((s, i) => ({ i, x0: Math.min(s.a[0], s.b[0]) - tol, x1: Math.max(s.a[0], s.b[0]) + tol, y0: Math.min(s.a[1], s.b[1]) - tol, y1: Math.max(s.a[1], s.b[1]) + tol }));
  boxes.sort((p, q) => p.x0 - q.x0);
  for (let m = 0; m < boxes.length; m++) {
    const P = boxes[m];
    for (let k = m + 1; k < boxes.length && boxes[k].x0 <= P.x1; k++) {
      const Q = boxes[k];
      if (Q.y0 > P.y1 || Q.y1 < P.y0) continue;
      crossings(segs[P.i], segs[Q.i], tol, (t, u, p) => {
        const v = vertexAt(p);
        if (t !== null) cuts[P.i].push([t, v]);
        if (u !== null) cuts[Q.i].push([u, v]);
      });
    }
  }

  // The pieces between cuts, one edge per pair of points, with the entities
  // they lie on.
  const edges = new Map();
  segs.forEach((s, i) => {
    const list = cuts[i].sort((p, q) => p[0] - q[0]);
    for (let j = 0; j + 1 < list.length; j++) {
      const u = list[j][1], v = list[j + 1][1];
      if (u === v) continue;
      const key = u < v ? `${u},${v}` : `${v},${u}`;
      const edge = edges.get(key);
      if (edge) edge.entities.add(s.entity);
      else edges.set(key, { u: Math.min(u, v), v: Math.max(u, v), entities: new Set([s.entity]) });
    }
  });

  // Loose ends close nothing: prune them, and what they hang from, away.
  const degree = new Map();
  const bump = (v, by) => degree.set(v, (degree.get(v) ?? 0) + by);
  for (const e of edges.values()) {
    bump(e.u, 1);
    bump(e.v, 1);
  }
  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const [key, e] of edges) {
      if (degree.get(e.u) > 1 && degree.get(e.v) > 1) continue;
      edges.delete(key);
      bump(e.u, -1);
      bump(e.v, -1);
      pruned = true;
    }
  }

  // Half-edges, each vertex's outgoing ones in anticlockwise order.
  const half = [];
  const out = new Map();
  for (const e of edges.values()) {
    const h = half.length;
    half.push({ from: e.u, to: e.v, twin: h + 1, edge: e }, { from: e.v, to: e.u, twin: h, edge: e });
    for (const k of [h, h + 1]) {
      const from = half[k].from;
      if (!out.has(from)) out.set(from, []);
      out.get(from).push(k);
    }
  }
  const slot = new Array(half.length);
  for (const list of out.values()) {
    list.sort((p, q) => angleOf(half[p]) - angleOf(half[q]));
    list.forEach((h, i) => (slot[h] = i));
  }
  function angleOf(h) {
    const a = verts[h.from], b = verts[h.to];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // The face on the left: at the end of h, the outgoing edge just clockwise of
  // the way back.
  const next = (h) => {
    const back = half[h].twin;
    const list = out.get(half[h].to);
    return list[(slot[back] - 1 + list.length) % list.length];
  };

  // Walk every cycle: anticlockwise ones are faces, clockwise ones the outer
  // edge of a connected piece (seen from outside).
  const seen = new Uint8Array(half.length);
  const cycles = [];
  for (let h0 = 0; h0 < half.length; h0++) {
    if (seen[h0]) continue;
    const loop = [];
    let h = h0;
    for (let guard = 0; guard <= half.length && !seen[h]; guard++) {
      seen[h] = 1;
      loop.push(h);
      h = next(h);
    }
    const points = loop.map((k) => verts[half[k].from]);
    const entitiesOn = new Set();
    for (const k of loop) for (const id of half[k].edge.entities) entitiesOn.add(id);
    cycles.push({ halves: loop, points, area: polygonArea(points), entities: entitiesOn, vertex: half[loop[0]].from });
  }

  // Connected pieces (union-find on vertices).
  const parent = new Map();
  const find = (v) => {
    while (parent.has(v) && parent.get(v) !== v) {
      parent.set(v, parent.get(parent.get(v)) ?? parent.get(v));
      v = parent.get(v);
    }
    return v;
  };
  for (const e of edges.values()) {
    if (!parent.has(e.u)) parent.set(e.u, e.u);
    if (!parent.has(e.v)) parent.set(e.v, e.v);
    const a = find(e.u), b = find(e.v);
    if (a !== b) parent.set(a, b);
  }

  const minArea = tol * extent;
  const faces = cycles.filter((c) => c.area > minArea);
  const outers = cycles.filter((c) => c.area < 0);
  for (const c of [...faces, ...outers]) c.piece = find(c.vertex);

  // Each piece sits in the smallest face of another piece round it (if any):
  // its outer edge is a hole in that face, and it's a level deeper.
  const holder = new Map();
  for (const o of outers) {
    const p = verts[o.vertex];
    let best = null;
    for (const f of faces) {
      if (f.piece === o.piece || (best && f.area >= best.area)) continue;
      if (pointInPolygon(p, f.points)) best = f;
    }
    holder.set(o.piece, { outer: o, face: best });
  }
  const depthMemo = new Map();
  const depthOf = (piece, guard = 0) => {
    if (depthMemo.has(piece)) return depthMemo.get(piece);
    const face = holder.get(piece)?.face;
    const d = face && guard < 64 ? depthOf(face.piece, guard + 1) + 1 : 0;
    depthMemo.set(piece, d);
    return d;
  };

  const regions = [];
  const used = new Set();
  for (const f of faces) {
    const holes = [];
    const ids = new Set(f.entities);
    for (const { outer, face } of holder.values()) {
      if (face !== f) continue;
      holes.push(outer.points);
      for (const id of outer.entities) ids.add(id);
    }
    const area = f.area + holes.reduce((s, h) => s + polygonArea(h), 0);
    if (area <= minArea) continue;
    const tris = triangulate(f.points, holes);
    const point = insidePoint(f.points, holes, tris);
    for (const id of ids) used.add(id);
    regions.push({
      key: regionKey(point, ids, entities),
      outer: f.points,
      holes,
      area,
      point,
      tris,
      solid: depthOf(f.piece) % 2 === 0,
      entities: [...ids],
    });
  }
  // Keys are unique; the rare tie (curves meeting the same way twice) gets a
  // count, in order across the sketch.
  regions.sort((p, q) => p.point[0] - q.point[0] || p.point[1] - q.point[1]);
  const counts = new Map();
  for (const r of regions) {
    const n = counts.get(r.key) ?? 0;
    counts.set(r.key, n + 1);
    if (n) r.key = `${r.key}#${n + 1}`;
  }
  const open = entities.filter((e) => polylines.has(e.id) && !used.has(e.id)).map((e) => e.id);
  return { regions, open };
}

// Where segments s and r meet: calls hit(t, u, point) with t along s and u
// along r (null where that end isn't cut). Lines along each other cut each
// other at their ends.
function crossings(s, r, tol, hit) {
  const px = s.a[0], py = s.a[1], rx = s.b[0] - px, ry = s.b[1] - py;
  const qx = r.a[0], qy = r.a[1], sx = r.b[0] - qx, sy = r.b[1] - qy;
  const lr = Math.hypot(rx, ry), ls = Math.hypot(sx, sy);
  const wx = qx - px, wy = qy - py;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) <= 1e-12 * lr * ls) {
    if (Math.abs(wx * ry - wy * rx) / lr > tol) return;
    // Along each other: each one's ends that fall on the other.
    const onS = (p) => ((p[0] - px) * rx + (p[1] - py) * ry) / (lr * lr);
    const onR = (p) => ((p[0] - qx) * sx + (p[1] - qy) * sy) / (ls * ls);
    for (const p of [r.a, r.b]) {
      const t = onS(p);
      if (t > tol / lr && t < 1 - tol / lr) hit(t, null, p);
    }
    for (const p of [s.a, s.b]) {
      const u = onR(p);
      if (u > tol / ls && u < 1 - tol / ls) hit(null, u, p);
    }
    return;
  }
  let t = (wx * sy - wy * sx) / denom;
  let u = (wx * ry - wy * rx) / denom;
  const et = tol / lr, eu = tol / ls;
  if (t < -et || t > 1 + et || u < -eu || u > 1 + eu) return;
  t = Math.min(1, Math.max(0, t));
  u = Math.min(1, Math.max(0, u));
  // An end that touches the other: use the end itself, exactly.
  let p;
  if (t === 0 || t === 1) p = t === 0 ? s.a : s.b;
  else if (u === 0 || u === 1) p = u === 0 ? r.a : r.b;
  else p = [px + rx * t, py + ry * t];
  hit(t, u, p);
}

// three's triangulator wants points with x, y and equals: it drops a last
// point equal to the first. Ours never repeat, and no point may be dropped or
// the indices stop lining up with [outer, ...holes].
function triangulate(outer, holes) {
  const v = (p) => ({ x: p[0], y: p[1], equals: () => false });
  try {
    return ShapeUtils.triangulateShape(outer.map(v), holes.map((h) => h.map(v)));
  } catch {
    return [];
  }
}

// A point surely inside the region: the middle of its biggest triangle.
function insidePoint(outer, holes, tris) {
  const all = [outer, ...holes].flat();
  let best = null, bestArea = -1;
  for (const [i, j, k] of tris) {
    const a = all[i], b = all[j], c = all[k];
    if (!a || !b || !c) continue;
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
    if (area > bestArea) {
      bestArea = area;
      best = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    }
  }
  return best ?? outer[0];
}

// The curves round a region and which side of each it's on: + inside a closed
// curve (or a circle an arc is part of), or left of a line as it was drawn.
function regionKey(point, ids, entities) {
  const parts = [];
  for (const e of entities) {
    if (!ids.has(e.id)) continue;
    parts.push(`${e.id}${sideOf(e, point) ? "+" : "-"}`);
  }
  return parts.sort().join(",");
}

function sideOf(e, p) {
  switch (e.kind) {
    case "circle":
      return Math.hypot(p[0] - e.c[0], p[1] - e.c[1]) < e.r;
    case "arc": {
      const arc = arcThrough(e.a, e.m, e.b);
      if (arc) return Math.hypot(p[0] - arc.centre[0], p[1] - arc.centre[1]) < arc.radius;
      return (e.b[0] - e.a[0]) * (p[1] - e.a[1]) - (e.b[1] - e.a[1]) * (p[0] - e.a[0]) > 0;
    }
    case "line":
      return (e.b[0] - e.a[0]) * (p[1] - e.a[1]) - (e.b[1] - e.a[1]) * (p[0] - e.a[0]) > 0;
    case "rect":
      return pointInPolygon(p, rectCorners(e.a, e.b));
    case "polygon":
      return pointInPolygon(p, polygonCorners(e));
    default:
      return false;
  }
}

// The regions to extrude: those keyed in `keys` that still exist, or (none
// given, or none found) the solid ones. { regions, missing } with missing the
// keys no longer found.
export function pickRegions(found, keys) {
  if (!keys?.length) return { regions: found.regions.filter((r) => r.solid), missing: [] };
  const byKey = new Map(found.regions.map((r) => [r.key, r]));
  const regions = keys.map((k) => byKey.get(k)).filter(Boolean);
  const missing = keys.filter((k) => !byKey.has(k));
  return { regions: regions.length ? regions : found.regions.filter((r) => r.solid), missing };
}

// The region under a point, or null (the smallest, if they nest).
export function regionAt(found, p) {
  let best = null;
  for (const r of found.regions) {
    if (!pointInPolygon(p, r.outer) || r.holes.some((h) => pointInPolygon(p, h))) continue;
    if (!best || r.area < best.area) best = r;
  }
  return best;
}

// --- snapping ---------------------------------------------------------------

// The sketch's curves as World Drive's snaps.js takes them (candidatesFor):
// corners and ends, middles of sides, centres, and the curves themselves for
// crossings and nearest points.
export function snapShapes(entities, nameOf = (e, i) => `${ENTITY_NAMES[e.kind] ?? "Curve"} ${i + 1}`) {
  const footprints = [], polylines = [], circles = [], spots = [];
  entities.forEach((e, i) => {
    const name = nameOf(e, i);
    const ref = e.id;
    const pl = entityPolyline(e);
    if (!pl) return;
    if (e.kind === "line") polylines.push({ name, points: pl.points, closed: false, ref });
    else if (e.kind === "rect") footprints.push({ name, corners: pl.points, centre: entityCentre(e), ref });
    else if (e.kind === "polygon") footprints.push({ name, corners: pl.points, centre: e.c, ref });
    else if (e.kind === "circle") {
      circles.push({ name, centre: e.c, ref });
      polylines.push({ name, points: pl.points, closed: true, smooth: pl.points.map((_, k) => k), ref });
      for (let q = 0; q < 4; q++) spots.push({ name, kind: "end", at: [e.c[0] + e.r * Math.cos((q * Math.PI) / 2), e.c[1] + e.r * Math.sin((q * Math.PI) / 2)], ref });
    } else if (e.kind === "arc") {
      const n = pl.points.length;
      polylines.push({ name, points: pl.points, closed: false, smooth: pl.arc ? pl.points.map((_, k) => k).slice(1, n - 1) : [], ref });
      if (pl.arc) {
        spots.push({ name, kind: "centre", at: pl.arc.centre, ref });
        const t = pl.arc.start + pl.arc.sweep / 2;
        spots.push({ name, kind: "mid", at: [pl.arc.centre[0] + pl.arc.radius * Math.cos(t), pl.arc.centre[1] + pl.arc.radius * Math.sin(t)], ref });
      }
    }
  });
  return { footprints, polylines, circles, spots };
}

// --- measurements, as the inspector shows and edits them ---------------------

export function lineLength(e) {
  return Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
}

export function lineAngle(e) {
  const a = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) / DEG;
  return ((a % 360) + 360) % 360;
}

// The line with its end moved to make it `length` long, or turned to `angle`
// degrees, its start kept.
export function withLength(e, length) {
  const t = lineAngle(e) * DEG;
  return { ...e, b: [e.a[0] + length * Math.cos(t), e.a[1] + length * Math.sin(t)] };
}

export function withAngle(e, angle) {
  const l = lineLength(e);
  return { ...e, b: [e.a[0] + l * Math.cos(angle * DEG), e.a[1] + l * Math.sin(angle * DEG)] };
}

// A rectangle resized from its first corner, keeping which way it was drawn.
export function withSize(e, w, h) {
  const sx = Math.sign(e.b[0] - e.a[0]) || 1, sy = Math.sign(e.b[1] - e.a[1]) || 1;
  return { ...e, b: [e.a[0] + sx * w, e.a[1] + sy * h] };
}

// Across the flats of a regular polygon (a hex nut's spanner size), and back.
export const acrossFlats = (e) => 2 * e.r * Math.cos(Math.PI / Math.max(3, e.sides));
export const radiusForFlats = (flats, sides) => flats / (2 * Math.cos(Math.PI / Math.max(3, sides)));

// Every entity moved by [du, dv].
export function moveEntity(e, d) {
  const m = (p) => [p[0] + d[0], p[1] + d[1]];
  if (e.kind === "circle" || e.kind === "polygon") return { ...e, c: m(e.c) };
  if (e.kind === "arc") return { ...e, a: m(e.a), b: m(e.b), m: m(e.m) };
  return { ...e, a: m(e.a), b: m(e.b) };
}
