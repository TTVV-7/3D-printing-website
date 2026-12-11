// Sketch constraints, as Shapr3D and Fusion have them: rules a sketch's
// curves keep (these two points are one, this line is level, these two are
// the same length) and dimensions that drive them (this side is 40 mm). The
// sketch's curves stay the plain entities sketch.js knows; a solver moves
// them as little as it can to keep every rule, after each edit and while a
// point or a curve is dragged. Plain numbers, no wasm, no DOM.
//
// A constraint is { id, type, refs: [ref, ...], value?, ... }:
//   coincident  [point, point]           the same point
//   on          [point, curve]           the point on the line or circle
//   horizontal  [line] | [point, point]  level
//   vertical    [line] | [point, point]  plumb
//   parallel    [line, line]
//   perpendicular [line, line]
//   tangent     [line, circle] | [circle, circle] (inner: one inside the other)
//   equal       [line, line] | [circle, circle]   same length, same radius
//   concentric  [circle, circle]
//   midpoint    [point, line]            the point in the middle of the line
//   symmetric   [point, point, line]     mirrored about the line
//   fix         [entity] (params)        held where it is
//   distance    [line] | [point, point] | [point, line] | [line, line], value mm
//   hdistance   [point, point], value mm across (sign: which way)
//   vdistance   [point, point], value mm up (sign)
//   radius      [circle], value mm (diameter: true shows it across)
//   angle       [line, line], value degrees (sign: which way round)
//
// A ref names a point or a curve of an entity: "e3" (a line, circle or arc),
// "e3:a", "e3:b" (a line's or an arc's ends), "e3:c" (a centre), "e2:k0".."k3"
// (a rectangle's corners, anticlockwise from its lowest-left; a polygon's
// corners k0..), "e2:s0".."s3" (their sides, s0 from k0 to k1), "o" (the
// sketch's origin), "x" and "y" (its axes).

import { arcThrough, polygonCorners, rectCorners } from "./sketch.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export const CONSTRAINT_NAMES = {
  coincident: "Coincident",
  on: "On curve",
  horizontal: "Horizontal",
  vertical: "Vertical",
  parallel: "Parallel",
  perpendicular: "Perpendicular",
  tangent: "Tangent",
  equal: "Equal",
  concentric: "Concentric",
  midpoint: "Midpoint",
  symmetric: "Symmetric",
  fix: "Fixed",
  distance: "Distance",
  hdistance: "Horizontal distance",
  vdistance: "Vertical distance",
  radius: "Radius",
  angle: "Angle",
};
export const DIMENSIONS = ["distance", "hdistance", "vdistance", "radius", "angle"];
export const isDimension = (c) => DIMENSIONS.includes(c.type);

// --- references ------------------------------------------------------------------

export function parseRef(ref) {
  const i = ref.indexOf(":");
  return i < 0 ? { id: ref, part: "" } : { id: ref.slice(0, i), part: ref.slice(i + 1) };
}
export const refEntity = (ref) => parseRef(ref).id;
const BUILT_IN = new Set(["o", "x", "y"]);

// What an entity's points and curves are, from the entity.
//   points: { name: [u, v] }, curves: { name: { p, q } (a line) | { c, r } (a circle) }
export function geometryOf(e) {
  switch (e.kind) {
    case "line":
      return { points: { a: e.a, b: e.b }, curves: { "": { p: e.a, q: e.b } } };
    case "rect": {
      const k = rectCorners(e.a, e.b);
      const points = { c: [(k[0][0] + k[2][0]) / 2, (k[0][1] + k[2][1]) / 2] };
      const curves = {};
      k.forEach((p, i) => {
        points[`k${i}`] = p;
        curves[`s${i}`] = { p, q: k[(i + 1) % 4] };
      });
      return { points, curves };
    }
    case "circle":
      return { points: { c: e.c }, curves: { "": { c: e.c, r: e.r } } };
    case "arc": {
      const arc = arcThrough(e.a, e.m, e.b);
      if (!arc) return { points: { a: e.a, b: e.b }, curves: { "": { p: e.a, q: e.b } } };
      return { points: { a: e.a, b: e.b, c: arc.centre }, curves: { "": { c: arc.centre, r: arc.radius } } };
    }
    case "polygon": {
      const k = polygonCorners(e);
      const points = { c: e.c };
      const curves = {};
      k.forEach((p, i) => {
        points[`k${i}`] = p;
        curves[`s${i}`] = { p, q: k[(i + 1) % k.length] };
      });
      return { points, curves };
    }
    default:
      return { points: {}, curves: {} };
  }
}

const ORIGIN = { points: { "": [0, 0] }, curves: {} };
const X_AXIS = { points: {}, curves: { "": { p: [0, 0], q: [1, 0], infinite: true } } };
const Y_AXIS = { points: {}, curves: { "": { p: [0, 0], q: [0, 1], infinite: true } } };
const builtIn = (id) => (id === "o" ? ORIGIN : id === "x" ? X_AXIS : id === "y" ? Y_AXIS : null);

// 'point', 'line', 'circle', 'entity' (a whole rectangle or polygon), or null.
export function refKind(ref, byId) {
  const { id, part } = parseRef(ref);
  const g = builtIn(id) ?? (byId.get(id) ? geometryOf(byId.get(id)) : null);
  if (!g) return null;
  if (part in g.points && !(part === "" && g.curves[""])) return "point";
  const c = g.curves[part];
  if (c) return c.r !== undefined ? "circle" : "line";
  if (part === "" && byId.get(id)) return "entity";
  return null;
}

// --- what each constraint asks, as numbers that are 0 when it's kept --------------------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (v) => Math.hypot(v[0], v[1]);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (v) => {
  const l = len(v) || 1e-12;
  return [v[0] / l, v[1] / l];
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lineDistance = (pt, l) => cross(unit(sub(l.q, l.p)), sub(pt, l.p));
const signedAngle = (l1, l2) => Math.atan2(cross(sub(l1.q, l1.p), sub(l2.q, l2.p)), dot(sub(l1.q, l1.p), sub(l2.q, l2.p)));

function residuals(c, P, C, out) {
  const [r0, r1, r2] = c.refs;
  switch (c.type) {
    case "coincident": {
      const d = sub(P(r0), P(r1));
      out.push(d[0], d[1]);
      return;
    }
    case "on": {
      const cv = C(r1), pt = P(r0);
      out.push(cv.r !== undefined ? len(sub(pt, cv.c)) - cv.r : lineDistance(pt, cv));
      return;
    }
    case "horizontal":
    case "vertical": {
      const [p, q] = r1 ? [P(r0), P(r1)] : [C(r0).p, C(r0).q];
      out.push(c.type === "horizontal" ? q[1] - p[1] : q[0] - p[0]);
      return;
    }
    case "parallel":
    case "perpendicular": {
      const a = unit(sub(C(r0).q, C(r0).p)), b = unit(sub(C(r1).q, C(r1).p));
      out.push((c.type === "parallel" ? cross(a, b) : dot(a, b)) * 10);
      return;
    }
    case "tangent": {
      const a = C(r0), b = C(r1);
      if (a.r === undefined) out.push(Math.abs(lineDistance(b.c, a)) - b.r);
      else if (b.r === undefined) out.push(Math.abs(lineDistance(a.c, b)) - a.r);
      else out.push(len(sub(a.c, b.c)) - (c.inner ? Math.abs(a.r - b.r) : a.r + b.r));
      return;
    }
    case "equal": {
      const a = C(r0), b = C(r1);
      const size = (x) => (x.r !== undefined ? x.r : len(sub(x.q, x.p)));
      out.push(size(a) - size(b));
      return;
    }
    case "concentric": {
      const d = sub(C(r0).c, C(r1).c);
      out.push(d[0], d[1]);
      return;
    }
    case "midpoint": {
      const l = C(r1), pt = P(r0);
      out.push(pt[0] - (l.p[0] + l.q[0]) / 2, pt[1] - (l.p[1] + l.q[1]) / 2);
      return;
    }
    case "symmetric": {
      const a = P(r0), b = P(r1), l = C(r2);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const d = unit(sub(l.q, l.p));
      out.push(lineDistance(mid, l), dot(d, sub(b, a)));
      return;
    }
    case "fix":
      // Handled by the solver, which holds the entity's numbers.
      return;
    case "distance": {
      if (!r1) {
        const l = C(r0);
        out.push(l.r !== undefined ? l.r - c.value : len(sub(l.q, l.p)) - c.value);
        return;
      }
      const k0 = c.kinds?.[0], k1 = c.kinds?.[1];
      if (k0 === "point" && k1 === "point") out.push(len(sub(P(r0), P(r1))) - c.value);
      else if (k0 === "point") out.push(Math.abs(lineDistance(P(r0), C(r1))) - c.value);
      else if (k1 === "point") out.push(Math.abs(lineDistance(P(r1), C(r0))) - c.value);
      else out.push(Math.abs(lineDistance(C(r0).p, C(r1))) - c.value);
      return;
    }
    case "hdistance":
    case "vdistance": {
      const d = sub(P(r1), P(r0));
      out.push((c.type === "hdistance" ? d[0] : d[1]) * (c.sign || 1) - c.value);
      return;
    }
    case "radius":
      out.push(C(r0).r - (c.diameter ? c.value / 2 : c.value));
      return;
    case "angle":
      out.push(wrap(signedAngle(C(r0), C(r1)) - (c.sign || 1) * c.value * DEG) * 10);
      return;
    default:
  }
}

// How many numbers a constraint asks to be 0.
const ARITY = { coincident: 2, concentric: 2, midpoint: 2, symmetric: 2, fix: 0 };
const arity = (c) => ARITY[c.type] ?? 1;

// --- an entity as numbers and back ------------------------------------------------------

// An arc solves as its centre, radius and two angles (five numbers, not the
// six of its three points, so it can't wander along itself), turning the way
// it was drawn.
function toNumbers(e) {
  switch (e.kind) {
    case "line":
    case "rect":
      return [e.a[0], e.a[1], e.b[0], e.b[1]];
    case "circle":
      return [e.c[0], e.c[1], e.r];
    case "polygon":
      return [e.c[0], e.c[1], e.r, (e.rot ?? 0) * DEG];
    case "arc": {
      const arc = arcThrough(e.a, e.m, e.b);
      if (!arc) return [e.a[0], e.a[1], e.b[0], e.b[1], e.m[0], e.m[1]];
      return [arc.centre[0], arc.centre[1], arc.radius, arc.start, arc.start + arc.sweep];
    }
    default:
      return [];
  }
}

function fromNumbers(e, v) {
  switch (e.kind) {
    case "line":
    case "rect":
      return { ...e, a: [v[0], v[1]], b: [v[2], v[3]] };
    case "circle":
      return { ...e, c: [v[0], v[1]], r: Math.abs(v[2]) };
    case "polygon":
      return { ...e, c: [v[0], v[1]], r: Math.abs(v[2]), rot: v[3] / DEG };
    case "arc": {
      if (v.length === 6) return { ...e, a: [v[0], v[1]], b: [v[2], v[3]], m: [v[4], v[5]] };
      const [cx, cy, r, t0, t1] = v;
      const at = (t) => [cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)];
      return { ...e, a: at(t0), b: at(t1), m: at((t0 + t1) / 2) };
    }
    default:
      return e;
  }
}

// --- the solver -----------------------------------------------------------------------

// A system: the entities that move (their numbers in one vector) and the
// constraints on them, with a way to work out every constraint's numbers.
function system(entities, constraints, { hold = new Set(), only = null } = {}) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const touched = new Set();
  for (const c of constraints) for (const r of c.refs) touched.add(refEntity(r));
  if (only) for (const id of only) touched.add(id);
  const vars = [];
  const slices = new Map();
  const x = [];
  for (const e of entities) {
    if (!touched.has(e.id) || hold.has(e.id)) continue;
    const nums = toNumbers(e);
    slices.set(e.id, { from: x.length, n: nums.length, e });
    nums.forEach((v, k) => {
      vars.push({ id: e.id, k });
      x.push(v);
    });
  }
  const live = constraints.filter((c) => c.refs.every((r) => BUILT_IN.has(refEntity(r)) || byId.has(refEntity(r))));
  // Fixed entities hold their numbers as constraints of their own.
  const fixes = [];
  for (const c of live) {
    if (c.type !== "fix") continue;
    const s = slices.get(refEntity(c.refs[0]));
    if (s && Array.isArray(c.params) && c.params.length === s.n) fixes.push({ from: s.from, params: c.params });
  }
  const rows = [];
  let m = 0;
  for (const c of live) {
    const n = arity(c);
    rows.push({ c, from: m, n, ids: [...new Set(c.refs.map(refEntity))] });
    m += n;
  }
  for (const f of fixes) {
    f.row = m;
    m += f.params.length;
  }
  return { byId, vars, slices, x, rows, fixes, m };
}

function evaluate(sys, x, rowsToDo = sys.rows) {
  const cache = new Map();
  const geom = (id) => {
    const b = builtIn(id);
    if (b) return b;
    let g = cache.get(id);
    if (!g) {
      const s = sys.slices.get(id);
      const e = s ? fromNumbers(s.e, x.slice(s.from, s.from + s.n)) : sys.byId.get(id);
      g = geometryOf(e);
      cache.set(id, g);
    }
    return g;
  };
  const P = (ref) => {
    const { id, part } = parseRef(ref);
    return geom(id).points[part] ?? [0, 0];
  };
  const C = (ref) => {
    const { id, part } = parseRef(ref);
    return geom(id).curves[part] ?? { p: [0, 0], q: [1, 0] };
  };
  const out = new Map();
  for (const row of rowsToDo) {
    const vals = [];
    residuals(row.c, P, C, vals);
    while (vals.length < row.n) vals.push(0);
    out.set(row, vals.map((v) => (Number.isFinite(v) ? v : 1e3)));
  }
  return out;
}

function residualVector(sys, x, extra = null) {
  const r = new Array(sys.m).fill(0);
  for (const [row, vals] of evaluate(sys, x)) vals.forEach((v, i) => (r[row.from + i] = v));
  for (const f of sys.fixes) f.params.forEach((p, i) => (r[f.row + i] = x[f.from + i] - p));
  return extra ? r.concat(extra(x)) : r;
}

// The Jacobian, column by column: a nudge to one number changes only the
// constraints on its entity.
function jacobian(sys, x, extra = null, extraJ = null) {
  const n = x.length;
  const rowsOf = new Map();
  for (const row of sys.rows) for (const id of row.ids) {
    if (!rowsOf.has(id)) rowsOf.set(id, []);
    rowsOf.get(id).push(row);
  }
  const extraRows = extra ? extra(x).length : 0;
  const J = Array.from({ length: sys.m + extraRows }, () => new Float64Array(n));
  for (let j = 0; j < n; j++) {
    const { id } = sys.vars[j];
    const rows = rowsOf.get(id) ?? [];
    const h = 1e-6 * Math.max(1, Math.abs(x[j]));
    const xp = x.slice(), xm = x.slice();
    xp[j] += h;
    xm[j] -= h;
    if (rows.length) {
      const fp = evaluate(sys, xp, rows), fm = evaluate(sys, xm, rows);
      for (const row of rows) {
        const a = fp.get(row), b = fm.get(row);
        for (let i = 0; i < row.n; i++) J[row.from + i][j] = (a[i] - b[i]) / (2 * h);
      }
    }
    if (extraJ) extraJ(J, sys.m, j, xp, xm, h);
  }
  for (const f of sys.fixes) f.params.forEach((_, i) => (J[f.row + i][f.from + i] = 1));
  return J;
}

// (JᵀJ + λI) dx = -Jᵀr, by Gaussian elimination.
function step(J, r, lambda) {
  const n = J[0]?.length ?? 0;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < J.length; i++) {
    const row = J[i], ri = r[i];
    for (let a = 0; a < n; a++) {
      const va = row[a];
      if (!va) continue;
      A[a][n] -= va * ri;
      for (let b = a; b < n; b++) if (row[b]) A[a][b] += va * row[b];
    }
  }
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < a; b++) A[a][b] = A[b][a];
    A[a][a] += lambda * (1 + A[a][a]);
  }
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    [A[k], A[p]] = [A[p], A[k]];
    const d = A[k][k];
    if (Math.abs(d) < 1e-14) continue;
    for (let i = k + 1; i < n; i++) {
      const f = A[i][k] / d;
      if (!f) continue;
      for (let j = k; j <= n; j++) A[i][j] -= f * A[k][j];
    }
  }
  const dx = new Array(n).fill(0);
  for (let k = n - 1; k >= 0; k--) {
    let s = A[k][n];
    for (let j = k + 1; j < n; j++) s -= A[k][j] * dx[j];
    dx[k] = Math.abs(A[k][k]) < 1e-14 ? 0 : s / A[k][k];
  }
  return dx;
}

const norm2 = (r) => r.reduce((s, v) => s + v * v, 0);

function levenberg(sys, x0, { extra = null, extraJ = null, iterations = 80, tol = 1e-9 } = {}) {
  let x = x0.slice();
  let r = residualVector(sys, x, extra);
  let cost = norm2(r);
  let lambda = 1e-4;
  for (let it = 0; it < iterations && cost > tol * tol && x.length; it++) {
    const J = jacobian(sys, x, extra, extraJ);
    let improved = false;
    for (let tries = 0; tries < 12; tries++) {
      const dx = step(J, r, lambda);
      const xn = x.map((v, i) => v + dx[i]);
      const rn = residualVector(sys, xn, extra);
      const cn = norm2(rn);
      if (cn < cost) {
        x = xn;
        r = rn;
        improved = cost - cn > 1e-18 * (1 + cost);
        cost = cn;
        lambda = Math.max(1e-9, lambda / 4);
        break;
      }
      lambda *= 6;
    }
    if (!improved) break;
  }
  return { x, cost };
}

// Solves the sketch: { entities, ok, worst } with entities moved as little
// as possible to keep every constraint. Options:
//   hold: ids of entities kept exactly as they are (just edited by hand)
//   drag: { ref, to: [u, v] } a point or curve pulled toward a spot, or
//         { id, to: entity } an entity pulled toward a new shape
export function solve(entities, constraints = [], { hold = [], drag = null } = {}) {
  const only = drag ? [drag.id ?? refEntity(drag.ref)] : [];
  // Only what's joined, through constraints, to what's dragged or edited moves.
  const start = [...only, ...hold];
  if (start.length) constraints = joinedTo(constraints, start);
  const sys = system(entities, constraints, { hold: new Set(hold), only });
  if (!sys.x.length) return { entities, ok: true, worst: 0 };
  let x = sys.x;
  if (drag) {
    const pull = dragResiduals(sys, drag);
    if (pull) x = levenberg(sys, x, pull).x;
  }
  const { x: done } = levenberg(sys, x);
  const r = residualVector(sys, done);
  const worst = r.reduce((w, v) => Math.max(w, Math.abs(v)), 0);
  const out = entities.map((e) => {
    const s = sys.slices.get(e.id);
    return s ? fromNumbers(e, done.slice(s.from, s.from + s.n)) : e;
  });
  return { entities: out, ok: worst < 1e-5, worst };
}

function joinedTo(constraints, ids) {
  const seen = new Set(ids);
  const keep = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    constraints.forEach((c, i) => {
      if (keep.has(i)) return;
      const own = c.refs.map(refEntity).filter((id) => !BUILT_IN.has(id));
      if (!own.some((id) => seen.has(id))) return;
      keep.add(i);
      for (const id of own) if (!seen.has(id)) {
        seen.add(id);
        grew = true;
      }
    });
  }
  return constraints.filter((_, i) => keep.has(i));
}

// What a drag pulls on, as extra numbers to make small (weighted lightly, so
// the constraints win where they can't both be had).
function dragResiduals(sys, drag) {
  const W = 0.2;
  if (drag.id && drag.to) {
    const s = sys.slices.get(drag.id);
    if (!s) return null;
    const goal = toNumbers(drag.to);
    if (goal.length !== s.n) return null;
    const extra = (x) => goal.map((g, i) => W * (x[s.from + i] - g));
    const extraJ = (J, m, j) => {
      if (j >= s.from && j < s.from + s.n) J[m + j - s.from][j] = W;
    };
    return { extra, extraJ };
  }
  const { id, part } = parseRef(drag.ref);
  const s = sys.slices.get(id);
  if (!s) return null;
  const pointOf = (x) => {
    const g = geometryOf(fromNumbers(s.e, x.slice(s.from, s.from + s.n)));
    if (part in g.points && !(part === "" && g.curves[""])) return g.points[part];
    const cv = g.curves[part];
    // A circle pulled by its rim: the nearest rim point to where it's pulled to.
    if (cv?.r !== undefined) {
      const d = unit(sub(drag.to, cv.c));
      return [cv.c[0] + d[0] * cv.r, cv.c[1] + d[1] * cv.r];
    }
    return null;
  };
  const extra = (x) => {
    const p = pointOf(x);
    if (p) return [W * (p[0] - drag.to[0]), W * (p[1] - drag.to[1])];
    // A line or a whole entity pulled along: all of it moves by the same amount.
    const cur = x.slice(s.from, s.from + s.n);
    const goal = toNumbers(drag.shape ?? s.e);
    return goal.map((g, i) => W * (cur[i] - g));
  };
  const extraJ = (J, m, j, xp, xm, h) => {
    if (j < s.from || j >= s.from + s.n) return;
    const a = extra(xp), b = extra(xm);
    a.forEach((v, i) => (J[m + i][j] = (v - b[i]) / (2 * h)));
  };
  return { extra, extraJ };
}

// --- how free the sketch still is ------------------------------------------------------

// { dof: numbers still free, fixed: Set of entity ids that can't move at all,
//   free: Map id -> numbers free }. An entity with no constraints is free.
export function analyse(entities, constraints = []) {
  const sys = system(entities, constraints, { only: entities.map((e) => e.id) });
  const n = sys.x.length;
  if (!n) return { dof: 0, fixed: new Set() };
  const J = sys.m ? jacobian(sys, sys.x).map((row) => Array.from(row)) : [];
  // Row-reduce J to find the pivots; a number is held when it is a pivot and
  // its row has nothing in any free column.
  const tol = 1e-6;
  const pivots = [];
  let rank = 0;
  for (let col = 0; col < n && rank < J.length; col++) {
    let p = rank;
    for (let i = rank + 1; i < J.length; i++) if (Math.abs(J[i][col]) > Math.abs(J[p][col])) p = i;
    if (Math.abs(J[p]?.[col] ?? 0) < tol) continue;
    [J[rank], J[p]] = [J[p], J[rank]];
    const d = J[rank][col];
    for (let j = col; j < n; j++) J[rank][j] /= d;
    for (let i = 0; i < J.length; i++) {
      if (i === rank || !J[i][col]) continue;
      const f = J[i][col];
      for (let j = col; j < n; j++) J[i][j] -= f * J[rank][j];
    }
    pivots.push(col);
    rank++;
  }
  const pivotRow = new Map(pivots.map((col, i) => [col, i]));
  const freeCols = [];
  for (let j = 0; j < n; j++) if (!pivotRow.has(j)) freeCols.push(j);
  const held = (j) => pivotRow.has(j) && freeCols.every((f) => Math.abs(J[pivotRow.get(j)][f]) < tol);
  const fixed = new Set();
  for (const [id, s] of sys.slices) {
    let all = true;
    for (let k = 0; k < s.n; k++) if (!held(s.from + k)) all = false;
    if (all) fixed.add(id);
  }
  return { dof: freeCols.length, fixed, rank };
}

// The rank of the sketch's constraints: one more than before when a new
// constraint asks something the others don't already.
export function rankOf(entities, constraints) {
  return analyse(entities, constraints).rank ?? 0;
}

// --- making constraints ------------------------------------------------------------------

const near = (p, q, tol) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;

// The current size a dimension measures, and its sign, for a new one.
export function measure(type, refs, byId) {
  const kinds = refs.map((r) => refKind(r, byId));
  const g = (ref) => {
    const { id, part } = parseRef(ref);
    const geo = builtIn(id) ?? geometryOf(byId.get(id));
    return { pt: geo.points[part], cv: geo.curves[part] };
  };
  switch (type) {
    case "distance": {
      if (refs.length === 1) {
        const cv = g(refs[0]).cv;
        return { value: cv.r !== undefined ? cv.r : len(sub(cv.q, cv.p)), kinds };
      }
      const [a, b] = refs.map(g);
      if (kinds[0] === "point" && kinds[1] === "point") return { value: len(sub(a.pt, b.pt)), kinds };
      if (kinds[0] === "point") return { value: Math.abs(lineDistance(a.pt, b.cv)), kinds };
      if (kinds[1] === "point") return { value: Math.abs(lineDistance(b.pt, a.cv)), kinds };
      return { value: Math.abs(lineDistance(a.cv.p, b.cv)), kinds };
    }
    case "hdistance":
    case "vdistance": {
      const d = sub(g(refs[1]).pt, g(refs[0]).pt);
      const v = type === "hdistance" ? d[0] : d[1];
      return { value: Math.abs(v), sign: v < 0 ? -1 : 1 };
    }
    case "radius": {
      const cv = g(refs[0]).cv;
      return { value: cv.r };
    }
    case "angle": {
      const a = signedAngle(g(refs[0]).cv, g(refs[1]).cv) / DEG;
      return { value: Math.abs(a), sign: a < 0 ? -1 : 1 };
    }
    default:
      return {};
  }
}

// The constraints that fit what's picked (refs), in the order to offer
// them: [{ type, refs, ... }] ready to add (without an id).
export function constraintsFor(picks, entities) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const kinds = picks.map((r) => refKind(r, byId));
  const k = kinds.join(",");
  const out = [];
  const add = (type, refs = picks, extra = {}) => out.push({ type, refs, ...extra });
  const dim = (type, refs = picks, extra = {}) => out.push({ type, refs, ...measure(type, refs, byId), ...extra });
  const isCircle = (r) => refKind(r, byId) === "circle";
  const isFullCircle = (r) => byId.get(refEntity(r))?.kind === "circle";
  switch (k) {
    case "point,point":
      add("coincident");
      add("horizontal");
      add("vertical");
      dim("distance");
      dim("hdistance");
      dim("vdistance");
      break;
    case "point,line":
    case "line,point": {
      const [pt, ln] = kinds[0] === "point" ? picks : [picks[1], picks[0]];
      add("on", [pt, ln]);
      add("midpoint", [pt, ln]);
      dim("distance", [pt, ln]);
      break;
    }
    case "point,circle":
    case "circle,point": {
      const [pt, cv] = kinds[0] === "point" ? picks : [picks[1], picks[0]];
      add("on", [pt, cv]);
      break;
    }
    case "line":
      add("horizontal");
      add("vertical");
      dim("distance");
      break;
    case "line,line":
      add("parallel");
      add("perpendicular");
      add("equal");
      dim("angle");
      dim("distance");
      break;
    case "circle": {
      const r = measure("radius", picks, byId).value;
      const diameter = isFullCircle(picks[0]);
      add("radius", picks, { diameter, value: diameter ? r * 2 : r });
      break;
    }
    case "circle,circle": {
      const a = geometryOf(byId.get(refEntity(picks[0]))).curves[""];
      const b = geometryOf(byId.get(refEntity(picks[1]))).curves[""];
      const d = len(sub(a.c, b.c));
      add("concentric");
      add("equal");
      add("tangent", picks, { inner: d < Math.max(a.r, b.r) });
      break;
    }
    case "line,circle":
    case "circle,line":
      add("tangent", isCircle(picks[0]) ? [picks[1], picks[0]] : picks);
      break;
    case "point,point,line":
    case "point,line,point":
    case "line,point,point": {
      const ln = picks[kinds.indexOf("line")];
      add("symmetric", [...picks.filter((r) => r !== ln), ln]);
      break;
    }
    default:
  }
  if (picks.length === 1 && (kinds[0] === "point" || kinds[0] === "line" || kinds[0] === "circle" || kinds[0] === "entity")) {
    out.push({ type: "fix", refs: [refEntity(picks[0])], params: toNumbers(byId.get(refEntity(picks[0]))) });
  }
  return out;
}

// --- constraints made as you draw ---------------------------------------------------------

// The constraints a new entity gets from where it was drawn, as Shapr3D
// adds them: its ends on other ends (or the origin) are joined, an end on
// the middle of a line is held there, an end on a curve stays on it, a
// circle on another's centre shares it, and a line drawn level or plumb
// stays so.
export function inferConstraints(entities, e) {
  const others = entities.filter((o) => o.id !== e.id);
  const g = geometryOf(e);
  const scale = Math.max(1, ...Object.values(g.points).map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]))));
  const tol = 1e-6 * scale;
  const out = [];
  const own = e.kind === "line" || e.kind === "arc" ? ["a", "b", "c"] : e.kind === "circle" ? ["c"] : e.kind === "rect" ? ["k0", "k1", "k2", "k3", "c"] : e.kind === "polygon" ? ["c"] : [];
  const centreOf = (o) => (o.kind === "circle" || o.kind === "arc" ? `${o.id}:c` : null);
  for (const part of own) {
    const p = g.points[part];
    if (!p) continue;
    const ref = `${e.id}:${part}`;
    if (near(p, [0, 0], tol)) {
      out.push({ type: "coincident", refs: [ref, "o"] });
      continue;
    }
    let done = false;
    for (const o of others) {
      const og = geometryOf(o);
      for (const [name, q] of Object.entries(og.points)) {
        if (!near(p, q, tol)) continue;
        // Circles on one centre: concentric.
        if (part === "c" && (e.kind === "circle" || e.kind === "arc") && centreOf(o) === `${o.id}:${name}`) out.push({ type: "concentric", refs: [e.id, o.id] });
        else out.push({ type: "coincident", refs: [ref, `${o.id}:${name}`] });
        done = true;
        break;
      }
      if (done) break;
    }
    if (done || part === "c") continue;
    for (const o of others) {
      const og = geometryOf(o);
      for (const [name, cv] of Object.entries(og.curves)) {
        const cref = name ? `${o.id}:${name}` : o.id;
        if (cv.r !== undefined) {
          if (Math.abs(len(sub(p, cv.c)) - cv.r) <= tol) {
            out.push({ type: "on", refs: [ref, cref] });
            done = true;
          }
        } else {
          const mid = [(cv.p[0] + cv.q[0]) / 2, (cv.p[1] + cv.q[1]) / 2];
          if (near(p, mid, tol)) {
            out.push({ type: "midpoint", refs: [ref, cref] });
            done = true;
          } else {
            const d = sub(cv.q, cv.p);
            const t = dot(sub(p, cv.p), d) / (dot(d, d) || 1);
            if (t > 0 && t < 1 && Math.abs(lineDistance(p, cv)) <= tol) {
              out.push({ type: "on", refs: [ref, cref] });
              done = true;
            }
          }
        }
        if (done) break;
      }
      if (done) break;
    }
  }
  if (e.kind === "line") {
    if (Math.abs(e.b[1] - e.a[1]) <= tol) out.push({ type: "horizontal", refs: [e.id] });
    else if (Math.abs(e.b[0] - e.a[0]) <= tol) out.push({ type: "vertical", refs: [e.id] });
  }
  return out;
}

// --- keeping constraints tidy -------------------------------------------------------------

// The constraints that still have everything they name.
export function constraintsLeft(constraints, entities) {
  const ids = new Set(entities.map((e) => e.id));
  const byId = new Map(entities.map((e) => [e.id, e]));
  return constraints.filter((c) => c.refs.every((r) => {
    const id = refEntity(r);
    if (BUILT_IN.has(id)) return true;
    if (!ids.has(id)) return false;
    return c.type === "fix" || refKind(r, byId) !== null;
  }));
}

// Where a constraint's mark goes on the sketch ([u, v]), and the size a
// dimension measures now (for its label).
export function constraintSpot(c, entities) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const at = (ref) => {
    const { id, part } = parseRef(ref);
    const e = byId.get(id);
    const geo = builtIn(id) ?? (e ? geometryOf(e) : null);
    if (!geo) return null;
    if (part in geo.points && !(part === "" && geo.curves[""])) return { pt: geo.points[part] };
    const cv = geo.curves[part];
    if (cv) return { cv };
    if (e) return { pt: Object.values(geo.points)[0] };
    return null;
  };
  const spots = c.refs.map(at);
  if (spots.some((s) => !s)) return null;
  const mid = (cv) => (cv.r !== undefined ? [cv.c[0] + cv.r * Math.SQRT1_2, cv.c[1] + cv.r * Math.SQRT1_2] : cv.infinite ? [0, 0] : [(cv.p[0] + cv.q[0]) / 2, (cv.p[1] + cv.q[1]) / 2]);
  const where = (s) => s.pt ?? mid(s.cv);
  const pts = spots.map(where);
  // Dimensions: between what they measure; others: on the first thing.
  if (isDimension(c)) {
    if (pts.length === 1) return { at: pts[0], line: spots[0].cv && spots[0].cv.r === undefined ? [spots[0].cv.p, spots[0].cv.q] : null };
    const [a, b] = pts;
    // Across or up: measured square to the axis, off to one side.
    if ((c.type === "hdistance" || c.type === "vdistance") && spots[0].pt && spots[1].pt) {
      const corner = [b[0], a[1]];
      const from = c.type === "hdistance" ? a : corner, to = c.type === "hdistance" ? corner : b;
      return { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], line: [from, to] };
    }
    return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], line: spots[0].pt && spots[1].pt ? [a, b] : null };
  }
  return { at: pts[0], also: pts.slice(1) };
}

// The value to show on a dimension's label.
export function dimensionText(c) {
  const v = Math.round(c.value * 100) / 100;
  if (c.type === "angle") return `${v}°`;
  if (c.type === "radius") return c.diameter ? `⌀${Math.round(c.value * 100) / 100}` : `R${v}`;
  return `${v}`;
}
