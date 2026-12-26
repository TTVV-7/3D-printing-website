// Splits a customer's model into areas that can each take a colour.
//  - Several separate bodies in the file: one area per body.
//  - One solid body: areas are the smooth patches between sharp edges.
// Returns { ids: [one id per triangle, per geometry], count, kind, twins }
// where twins(id) lists the areas that are copies of it (four wheels, say).
// No three.js here, so it runs under node's tests too: a geometry only needs
// attributes.position.array, three corners per triangle.
const CREASE = Math.cos((40 * Math.PI) / 180);
const MAX_BODIES = 400;
const MAX_GROUPS = 60; // as MAX_AREAS in cloudflare/colour.js

// Corners at the same spot (to `step`, in file units) become one point.
// Returns { points: corner index of each point, corner: point of each corner }.
export function weld(p, step = 0.001) {
  const n = p.length / 3;
  let size = 1024;
  while (size < n * 1.5) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const corner = new Uint32Array(n);
  const points = [];
  const at = (i) => [Math.round(p[i * 3] / step), Math.round(p[i * 3 + 1] / step), Math.round(p[i * 3 + 2] / step)];
  const grid = new Float64Array(p.length);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(i);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
    h = (h ^ (h >>> 15)) & (size - 1);
    for (;;) {
      const k = table[h];
      if (k < 0) {
        const id = points.length;
        table[h] = id;
        points.push(i);
        grid[id * 3] = x;
        grid[id * 3 + 1] = y;
        grid[id * 3 + 2] = z;
        corner[i] = id;
        break;
      }
      if (grid[k * 3] === x && grid[k * 3 + 1] === y && grid[k * 3 + 2] === z) {
        corner[i] = k;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }
  return { points, corner };
}

export function findAreas(geometries) {
  const meshes = geometries.map((g) => mesh(g.attributes.position.array));
  const bodies = label(meshes, false);
  if (bodies.count > 1 && bodies.count <= MAX_BODIES) return { ...bodies, kind: "parts" };
  return { ...label(meshes, true), kind: "faces" };
}

// Each triangle's normal and area, and which triangles meet at each edge.
function mesh(p) {
  const n = p.length / 9;
  const normal = new Float32Array(n * 3);
  const area = new Float32Array(n);
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2];
    const vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const len = Math.hypot(x, y, z) || 1;
    normal[t * 3] = x / len;
    normal[t * 3 + 1] = y / len;
    normal[t * 3 + 2] = z / len;
    area[t] = len / 2;
  }

  // Half-edge h runs from corner h to the next corner of its triangle. They're
  // chained by the lower-numbered of their two points.
  const { points, corner } = weld(p);
  const after = (h) => (h % 3 === 2 ? h - 2 : h + 1);
  const head = new Int32Array(points.length).fill(-1);
  const next = new Int32Array(n * 3);
  for (let h = 0; h < n * 3; h++) {
    const lo = Math.min(corner[h], corner[after(h)]);
    next[h] = head[lo];
    head[lo] = h;
  }
  const pairs = [];
  for (let lo = 0; lo < points.length; lo++) {
    const byEnd = new Map();
    for (let h = head[lo]; h >= 0; h = next[h]) {
      const hi = Math.max(corner[h], corner[after(h)]);
      if (hi === lo) continue; // a triangle with no width
      if (byEnd.has(hi)) byEnd.get(hi).push(h);
      else byEnd.set(hi, [h]);
    }
    for (const [hi, hs] of byEnd) {
      if (hs.length === 2) pairs.push((hs[0] / 3) | 0, (hs[1] / 3) | 0);
      else if (hs.length > 2) aroundEdge(p, points[lo], points[hi], hs, (h) => corner[h] === lo, pairs);
    }
  }
  return { n, normal, area, pairs };
}

// More than two triangles on one edge: bodies that touch there. Each triangle
// goes with the next one round through solid material, so a tire and the hub
// it sits on stay two bodies.
function aroundEdge(p, a, b, hs, forward, pairs) {
  const get = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const unit = (u) => u.map((x) => x / (Math.hypot(...u) || 1));
  const from = get(a);
  const axis = unit(sub(get(b), from));
  let x = null, y = null;
  const faces = hs.map((h) => {
    const opposite = get(h - (h % 3) + ((h + 2) % 3));
    const d = sub(opposite, from);
    if (!x) {
      const along = dot(d, axis);
      x = unit(d.map((v, i) => v - along * axis[i]));
      y = cross(axis, x);
    }
    return { t: (h / 3) | 0, forward: forward(h), angle: Math.atan2(dot(d, y), dot(d, x)) };
  });
  for (const f of faces.filter((g) => g.forward)) {
    let best = null, least = Infinity;
    for (const g of faces) {
      if (g.forward) continue;
      let turn = f.angle - g.angle;
      while (turn < 1e-3) turn += 2 * Math.PI;
      if (turn < least) [best, least] = [g, turn];
    }
    if (best) pairs.push(f.t, best.t);
  }
}

function label(meshes, byCrease) {
  const ids = [];
  const stats = [];
  for (const { n, normal, area, pairs } of meshes) {
    const parent = Uint32Array.from({ length: n }, (_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    for (let k = 0; k < pairs.length; k += 2) {
      const i = pairs[k] * 3, j = pairs[k + 1] * 3;
      if (byCrease && normal[i] * normal[j] + normal[i + 1] * normal[j + 1] + normal[i + 2] * normal[j + 2] <= CREASE) continue;
      parent[find(pairs[k])] = find(pairs[k + 1]);
    }
    const out = new Uint32Array(n);
    const seen = new Map();
    for (let t = 0; t < n; t++) {
      const root = find(t);
      if (!seen.has(root)) {
        seen.set(root, stats.length);
        stats.push({ triangles: 0, area: 0 });
      }
      const id = seen.get(root);
      out[t] = id;
      stats[id].triangles++;
      stats[id].area += area[t];
    }
    ids.push(out);
  }
  const alike = (a, b) => a.triangles === b.triangles && Math.abs(a.area - b.area) < a.area * 0.002;
  const twins = (id) => stats.flatMap((s, i) => (i === id || alike(stats[id], s) ? [i] : []));
  return { ids, count: stats.length, twins, sizes: stats.map((s) => s.area) };
}

// The areas as Claude is asked about them, biggest first, with copies as one.
// On a model with a great many, the smallest are left out and take the main colour.
export function groupAreas(areas) {
  const groups = [];
  const seen = new Set();
  for (let id = 0; id < areas.count; id++) {
    if (seen.has(id)) continue;
    const ids = areas.kind === "parts" ? areas.twins(id).filter((i) => !seen.has(i)) : [id];
    ids.forEach((i) => seen.add(i));
    groups.push({ ids, size: ids.reduce((n, i) => n + areas.sizes[i], 0) });
  }
  return groups.sort((a, b) => b.size - a.size).slice(0, MAX_GROUPS).map((g) => g.ids);
}
