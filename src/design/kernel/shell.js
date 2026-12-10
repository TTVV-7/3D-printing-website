// Shell: hollow a body out to walls of a given thickness, leaving some of its
// faces open. Each face of the body is pushed in by the thickness into a slab
// (a flat face as one prism, a curved one triangle by triangle); the walls are
// the body where it overlaps those slabs. A face left open gets no slab, so the
// hollow inside runs out through it. Inner corners come out sharp, as in a CAD
// program's shell (each face moved in, not the body eroded by a ball).

const EPS = 0.002;

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function unit(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

// Which way, and how far, to move a corner in so it sits `t` inside each of
// the face planes around it (normals `ns`): least squares, exact for up to
// three planes. Capped, so a knife edge doesn't fling it across the part.
export function inward(ns, t) {
  const uniq = [];
  for (const n of ns) if (!uniq.some((u) => dot(u, n) > 0.9999)) uniq.push(n);
  let d;
  if (uniq.length === 1) d = uniq[0].map((v) => v * t);
  else if (uniq.length === 2) {
    const c = Math.max(-0.95, dot(uniq[0], uniq[1]));
    d = [0, 1, 2].map((i) => (t * (uniq[0][i] + uniq[1][i])) / (1 + c));
  } else {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const b = [0, 0, 0];
    for (const n of uniq) for (let i = 0; i < 3; i++) { b[i] += t * n[i]; for (let j = 0; j < 3; j++) A[i][j] += n[i] * n[j]; }
    const det = dot(A[0], cross(A[1], A[2]));
    if (Math.abs(det) < 1e-6 * uniq.length ** 3) {
      const avg = unit(uniq.reduce((s, n) => [s[0] + n[0], s[1] + n[1], s[2] + n[2]], [0, 0, 0]));
      const cos = Math.max(0.3, Math.min(...uniq.map((n) => dot(avg, n))));
      d = avg.map((v) => (v * t) / cos);
    } else {
      // Cramer's rule.
      const col = (k) => A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)));
      d = [0, 1, 2].map((k) => { const M = col(k); return dot(M[0], cross(M[1], M[2])) / det; });
    }
  }
  const l = Math.hypot(d[0], d[1], d[2]);
  return l > 3 * t ? d.map((v) => (v * 3 * t) / l) : d;
}

// The shelled body. `open` is a Set of face ids left open; `label(solid)`
// gives the inside walls their face id (and uses the solid up). Doesn't use
// up `body`.
//
// Each triangle of the body becomes a wedge: the triangle itself (a hair
// outside, so the walls' outer faces come from the body) and its corners moved
// in by the wall thickness. Neighbouring wedges share those moved corners, so
// they meet without gaps, inside corners included. The walls are the body
// where it overlaps the wedges. An open face makes no wedges and leaves its
// corners' moves to the faces that stay, so the walls end square at it.
export function shellSolid(wasm, body, { thickness, open = new Set(), label = (s) => s }) {
  const t = Number(thickness);
  if (!(t > 0)) throw new Error("Give the walls a thickness.");
  const { min, max } = body.boundingBox();
  const span = Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  if (2 * t >= span) throw new Error("The walls are as thick as the part is thin, so there's nothing left to hollow.");
  // Curved faces come as many small triangles; a coarser copy (within a
  // twentieth of the wall) makes far fewer wedges. Only the inside wall
  // follows it: the wedges reach out past it far enough to take in the real
  // outside.
  const tol = Math.min(0.25, Math.max(0.02, t * 0.05));
  const coarse = body.simplify(tol);
  const { numProp, vertProperties: p, triVerts: tv, faceID } = coarse.getMesh();
  coarse.delete();
  const V = (v) => [p[v * numProp], p[v * numProp + 1], p[v * numProp + 2]];
  const tris = [];
  const around = new Map();
  for (let k = 0; k < tv.length / 3; k++) {
    if (open.has(faceID?.[k] ?? 0)) continue;
    const ids = [tv[3 * k], tv[3 * k + 1], tv[3 * k + 2]];
    const [a, b, c] = ids.map(V);
    const raw = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...raw) < 1e-10) continue;
    const n = unit(raw);
    tris.push({ ids, pts: [a, b, c] });
    for (const v of ids) {
      if (!around.has(v)) around.set(v, []);
      around.get(v).push(n);
    }
  }
  if (!tris.length) throw new Error("Every face is open, so there are no walls left.");
  const moved = new Map();
  for (const [v, ns] of around) moved.set(v, inward(ns, t));
  // The outer corners go out (past the coarse copy's error) the same way the
  // inner ones go in, so that neighbours still share them.
  const wedges = tris.map(({ ids, pts }) => {
    const hull = [];
    pts.forEach((q, i) => {
      const d = moved.get(ids[i]);
      const k = (tol + EPS) / t;
      hull.push([q[0] + d[0] * k, q[1] + d[1] * k, q[2] + d[2] * k]);
      hull.push([q[0] - d[0], q[1] - d[1], q[2] - d[2]]);
    });
    return wasm.Manifold.hull(hull);
  });
  const walls = label(wasm.Manifold.union(wedges));
  for (const w of wedges) w.delete();
  const out = body.intersect(walls);
  walls.delete();
  return out;
}
