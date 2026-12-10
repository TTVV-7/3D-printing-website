// Fillets and chamfers on a body's edges. An edge is where two of its faces
// meet, named by those faces ({ feature, key } each, as sketches name the
// face they stand on) and a point near it, so it's found again after the
// history is rebuilt. Two kinds of edge can be rounded or cut:
//   - straight, between two flat faces (a box's edges, an extrude's sides)
//   - a round rim, a flat face meeting a curved one along a circle (the top of
//     a cylinder, the mouth of a hole)
// Each is made as a solid that's taken away from the body (an outside edge)
// or added to it (an inside corner, filled in): a wedge, less a cylinder (or
// a ring, on a rim) for a fillet.

import { add, cross, dot, len, norm, scale, segmentsFor, sub } from "./vec.js";
import { labelled } from "./solids.js";

const EPS = 0.01;

// The mesh's edges between two faces: [{ a, b, ta, tb }] with a, b the ends
// and ta, tb the triangles on face A's and face B's side.
function edgesBetween(mesh, idA, idB) {
  const { numProp, vertProperties: p, triVerts: tv, faceID } = mesh;
  const nVert = p.length / numProp;
  const at = (v) => [p[v * numProp], p[v * numProp + 1], p[v * numProp + 2]];
  const seen = new Map();
  const out = [];
  for (let t = 0; t < tv.length / 3; t++) {
    const f = faceID[t];
    if (f !== idA && f !== idB) continue;
    for (let k = 0; k < 3; k++) {
      const a = tv[3 * t + k], b = tv[3 * t + ((k + 1) % 3)];
      const key = a < b ? a * nVert + b : b * nVert + a;
      const other = seen.get(key);
      if (other === undefined) {
        seen.set(key, t);
        continue;
      }
      seen.delete(key);
      if (faceID[other] === f) continue;
      const [ta, tb] = f === idA ? [t, other] : [other, t];
      out.push({ a: at(a), b: at(b), ta, tb });
    }
  }
  const centre = (t) => {
    const c = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const v = at(tv[3 * t + k]);
      c[0] += v[0] / 3;
      c[1] += v[1] / 3;
      c[2] += v[2] / 3;
    }
    return c;
  };
  const normal = (t) => {
    const [a, b, c] = [0, 1, 2].map((k) => at(tv[3 * t + k]));
    return norm(cross(sub(b, a), sub(c, a)));
  };
  return out.map((e) => ({ ...e, ca: centre(e.ta), cb: centre(e.tb), na: normal(e.ta), nb: normal(e.tb) }));
}

// The edges joined end to end into runs; the run nearest `near`.
function nearestRun(segs, near) {
  const key = (p) => p.map((v) => Math.round(v * 1000)).join(",");
  const parent = segs.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const byPoint = new Map();
  segs.forEach((s, i) => {
    for (const p of [s.a, s.b]) {
      const k = key(p);
      if (byPoint.has(k)) parent[find(i)] = find(byPoint.get(k));
      else byPoint.set(k, i);
    }
  });
  const runs = new Map();
  segs.forEach((s, i) => {
    const r = find(i);
    if (!runs.has(r)) runs.set(r, []);
    runs.get(r).push(s);
  });
  let best = null, bestD = Infinity;
  for (const run of runs.values()) {
    for (const s of run) {
      const d = near ? Math.min(len(sub(s.a, near)), len(sub(s.b, near)), len(sub(scale(add(s.a, s.b), 0.5), near))) : 0;
      if (d < bestD) {
        bestD = d;
        best = run;
      }
    }
  }
  return best;
}

// The 2D outline to take away or add, in the plane across the edge, with
// the edge at the origin: tA and tB the ways into face A and face B, nA and
// nB the faces' outward normals. Returns a CrossSection or throws.
function profile(wasm, { tA, tB, nA, nB, style, size, convex }) {
  const cosPhi = Math.max(-1, Math.min(1, dot(tA, tB)));
  const phi = Math.acos(cosPhi);
  if (phi < 5 * Math.PI / 180 || phi > 175 * Math.PI / 180) throw new Error("Those faces meet too flat or too sharp to round.");
  // Outward from the solid for a cut, inward for a fill, so the wedge's sides
  // aren't exactly on the faces.
  const out = convex ? 1 : -1;
  const reach = style === "chamfer" ? size : size / Math.tan(phi / 2);
  const E = [out * EPS * (nA[0] + nB[0]), out * EPS * (nA[1] + nB[1])];
  const A = [reach * tA[0] + out * EPS * nA[0], reach * tA[1] + out * EPS * nA[1]];
  const B = [reach * tB[0] + out * EPS * nB[0], reach * tB[1] + out * EPS * nB[1]];
  let tri = [E, A, B];
  const area = (E[0] * (A[1] - B[1]) + A[0] * (B[1] - E[1]) + B[0] * (E[1] - A[1])) / 2;
  if (area < 0) tri = [E, B, A];
  const wedge = new wasm.CrossSection([tri]);
  if (style === "chamfer") return wedge;
  const bis = norm([tA[0] + tB[0], tA[1] + tB[1]]);
  const d = size / Math.sin(phi / 2);
  const disc = wasm.CrossSection.circle(size, segmentsFor(size) * 2).translate([bis[0] * d, bis[1] * d]);
  const cut = wedge.subtract(disc);
  wedge.delete();
  disc.delete();
  return cut;
}

// A straight edge between two flat faces.
function straightEdge(ctx, run, fa, fb, style, size, extend = () => 0) {
  const { wasm } = ctx;
  const dir = norm(cross(fa.n, fb.n));
  if (len(cross(fa.n, fb.n)) < 1e-3) throw new Error("Those faces don't meet at an angle.");
  const E0 = run[0].a;
  let t0 = Infinity, t1 = -Infinity;
  const ca = [0, 0, 0], cb = [0, 0, 0];
  for (const s of run) {
    for (const p of [s.a, s.b]) {
      const t = dot(sub(p, E0), dir);
      t0 = Math.min(t0, t);
      t1 = Math.max(t1, t);
      // Every point of a straight edge is on the line.
      if (len(sub(sub(p, E0), scale(dir, t))) > 0.01) throw new Error("That edge isn't straight.");
    }
    for (let i = 0; i < 3; i++) {
      ca[i] += s.ca[i];
      cb[i] += s.cb[i];
    }
  }
  const side = (n, c) => {
    const t = norm(cross(dir, n));
    return dot(t, sub(scale(c, 1 / run.length), E0)) >= 0 ? t : scale(t, -1);
  };
  const tA = side(fa.n, ca), tB = side(fb.n, cb);
  const convex = dot(tA, fb.n) < 0;
  // The plane across the edge: X along tA, Y the rest, Z along the edge.
  const X = tA, Y = norm(cross(dir, X));
  const to2 = (v) => [dot(v, X), dot(v, Y)];
  const section = profile(wasm, { tA: to2(tA), tB: to2(tB), nA: to2(fa.n), nB: to2(fb.n), style, size, convex });
  // An end that stops at an earlier round (of another fillet) runs on past
  // it to where the corner was, so the two rounds meet instead of leaving
  // the earlier one's corner standing.
  // (Only for an outside edge: past an inside one there'd be nothing to fill.)
  const more = (t) => (convex ? extend(add(E0, scale(dir, t))) : 0);
  const ext0 = EPS + more(t0), ext1 = EPS + more(t1);
  const raw = section.extrude(t1 - t0 + ext0 + ext1);
  section.delete();
  const origin = add(E0, scale(dir, t0 - ext0));
  const m = [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, dir[0], dir[1], dir[2], 0, origin[0], origin[1], origin[2], 1];
  const placed = raw.transform(m);
  raw.delete();
  return { solid: placed, convex, ends: [add(E0, scale(dir, t0)), add(E0, scale(dir, t1))], normals: [fa.n, fb.n] };
}

// Where three rounded edges of a box-like corner meet (three faces at right
// angles, every edge outside and filleted the same size), the corner is a
// ball: what's outside the ball, in the cube the three rounds share at that
// corner, is taken away too. Without it the rounds cross in a point.
// `made` is [{ ends, normals, convex }] of one fillet's straight edges.
// Returns the solids to take away.
export function cornerSolids(ctx, made, size) {
  const { wasm } = ctx;
  const key = (p) => p.map((v) => Math.round(v * 100)).join(",");
  const at = new Map();
  for (const m of made) {
    if (!m.convex || !m.ends) continue;
    for (const p of m.ends) {
      const k = key(p);
      if (!at.has(k)) at.set(k, { p, normals: [] });
      const here = at.get(k).normals;
      for (const n of m.normals) if (!here.some((h) => dot(h, n) > 0.999)) here.push(n);
    }
  }
  const out = [];
  for (const { p, normals } of at.values()) {
    if (normals.length !== 3) continue;
    const [n1, n2, n3] = normals;
    if (Math.abs(dot(n1, n2)) > 0.01 || Math.abs(dot(n1, n3)) > 0.01 || Math.abs(dot(n2, n3)) > 0.01) continue;
    // Edges meeting here: each pair of faces must have been rounded.
    const pairs = made.filter((m) => m.convex && m.ends?.some((e) => key(e) === key(p)));
    if (pairs.length < 3) continue;
    const corners = [];
    for (const s1 of [EPS, -size]) for (const s2 of [EPS, -size]) for (const s3 of [EPS, -size]) {
      corners.push(add(p, add(scale(n1, s1), add(scale(n2, s2), scale(n3, s3)))));
    }
    const cube = wasm.Manifold.hull(corners);
    const centre = add(p, scale(add(n1, add(n2, n3)), -size));
    const ball = wasm.Manifold.sphere(size, segmentsFor(size) * 2).translate(centre);
    out.push(cube.subtract(ball));
    cube.delete();
    ball.delete();
  }
  return out;
}

// A round rim: a flat face meeting a curved one along a circle.
function rimEdge(ctx, run, flat, style, size) {
  const { wasm } = ctx;
  const pts = [];
  const seen = new Set();
  for (const s of run) for (const p of [s.a, s.b]) {
    const k = p.map((v) => Math.round(v * 1000)).join(",");
    if (!seen.has(k)) {
      seen.add(k);
      pts.push(p);
    }
  }
  if (pts.length < 8) throw new Error("Only straight edges and round rims can be rounded.");
  const c = scale(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / pts.length);
  const axis = flat.n;
  const radial = (p) => sub(sub(p, c), scale(axis, dot(sub(p, c), axis)));
  const R = pts.reduce((s, p) => s + len(radial(p)), 0) / pts.length;
  if (pts.some((p) => Math.abs(len(radial(p)) - R) > Math.max(0.02, R * 0.01) || Math.abs(dot(sub(p, c), axis)) > 0.01)) {
    throw new Error("Only straight edges and round rims can be rounded.");
  }
  // In (out from the axis, up the axis) from the rim: the ways into the flat
  // face (A) and the curved one (B), and the curved face's outward normal.
  let ia = 0, ib = [0, 0], nb = [0, 0];
  for (const s of run) {
    const into = (q) => [len(radial(q)) - R, dot(sub(q, c), axis)];
    const r = norm(radial(scale(add(s.a, s.b), 0.5)));
    ia += into(s.ca)[0];
    const g = into(s.cb);
    ib = [ib[0] + g[0], ib[1] + g[1]];
    nb = [nb[0] + dot(s.nb, r), nb[1] + dot(s.nb, axis)];
  }
  const tA = [Math.sign(ia) || 1, 0];
  const tB = norm(ib);
  const nB = norm(nb);
  const nA = [0, 1];
  const convex = dot(tA, nB) < 0;
  const section = profile(wasm, { tA, tB, nA, nB, style, size, convex });
  // Revolved about the rim's axis, with as many steps as the rim has, lined
  // up with its corners so the facets match.
  const clipped = section.intersect(wasm.CrossSection.square([R + size * 4 + 1, size * 8 + 2], false).translate([-R, -size * 4 - 1]));
  section.delete();
  const shifted = clipped.translate([R, 0]);
  clipped.delete();
  const raw = shifted.revolve(pts.length);
  shifted.delete();
  const X = norm(radial(pts[0]));
  const Y = norm(cross(axis, X));
  const m = [X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, axis[0], axis[1], axis[2], 0, c[0], c[1], c[2], 1];
  const placed = raw.transform(m);
  raw.delete();
  return { solid: placed, convex };
}

// The solid that rounds or cuts one edge of `body` (a Manifold, left as it
// is): { solid (with face id `faceId` all over), convex } — take it away
// when convex, add it when not. fa and fb are the faces (evaluate.js
// findFace), `near` a point by the edge.
// How far a face reaches from a straight edge's line, square to it: the
// widest a round or bevel on that edge can be. (The face's farthest point,
// so a face that's narrow only near the edge still passes.)
function faceWidth(mesh, id, run) {
  const { numProp, vertProperties: p, triVerts: tv, faceID } = mesh;
  const o = run[0].a;
  const dir = norm(sub(run[0].b, o));
  let most = 0;
  for (let t = 0; t < tv.length / 3; t++) {
    if (faceID[t] !== id) continue;
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k] * numProp;
      const d = sub([p[v], p[v + 1], p[v + 2]], o);
      most = Math.max(most, len(sub(d, scale(dir, dot(d, dir)))));
    }
  }
  return most;
}

export function edgeSolid(ctx, body, fa, fb, near, { style = "fillet", size = 1, reachOf = () => 0 } = {}) {
  if (!(size > 0)) throw new Error("Its size is zero.");
  const mesh = body.getMesh();
  const segs = edgesBetween(mesh, fa.id, fb.id);
  if (!segs.length) throw new Error("Those faces don't meet any more.");
  const run = nearestRun(segs, near);
  // How far past an end to go: the most that any face meeting there asks
  // (reachOf(face id): an earlier round's size, else 0).
  const extend = (end) => {
    const { numProp, vertProperties: p, triVerts: tv, faceID } = mesh;
    let most = 0;
    for (let t = 0; t < tv.length / 3; t++) {
      for (let k = 0; k < 3; k++) {
        const v = tv[3 * t + k] * numProp;
        if (Math.abs(p[v] - end[0]) < 1e-3 && Math.abs(p[v + 1] - end[1]) < 1e-3 && Math.abs(p[v + 2] - end[2]) < 1e-3) {
          most = Math.max(most, reachOf(faceID[t]));
          break;
        }
      }
    }
    return most;
  };
  let made;
  if (fa.planar && fb.planar) {
    // A round or bevel wider than a face beside the edge runs off it, and
    // the shape that comes out is nonsense: say so instead.
    const narrowest = Math.min(faceWidth(mesh, fa.id, run), faceWidth(mesh, fb.id, run));
    if (size > narrowest + EPS) throw new Error(`It's bigger than a face beside the edge (${Math.round(narrowest * 10) / 10} mm across): make it ${Math.floor(narrowest * 10) / 10} mm or less.`);
    made = straightEdge(ctx, run, fa, fb, style, size, extend);
  }
  else if (fa.planar && !fb.planar) made = rimEdge(ctx, run, fa, style, size);
  else if (fb.planar && !fa.planar) made = rimEdge(ctx, run.map((s) => ({ ...s, ca: s.cb, cb: s.ca, na: s.nb, nb: s.na })), fb, style, size);
  else throw new Error("Only straight edges and round rims can be rounded.");
  return made;
}

// Labels a made edge solid with one face id, so the round or the cut is a
// face of its own once it's in the body.
export function labelEdge(ctx, solid, key) {
  const id = ctx.id(key);
  return labelled(ctx.wasm, solid, () => id);
}
