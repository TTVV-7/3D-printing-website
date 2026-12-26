// Splits a customer's model into areas that can each take a colour.
//  - Several separate bodies in the file: one area per body.
//  - One solid body: areas are the smooth patches between sharp edges.
// Returns { ids: [Uint16Array per geometry, one id per triangle], count, twins }
// where twins[id] lists the areas that are copies of it (four wheels, say).
const CREASE = Math.cos((40 * Math.PI) / 180);
const MAX_AREAS = 400;

export function findAreas(geometries) {
  const bodies = label(geometries, false);
  if (bodies.count > 1 && bodies.count <= MAX_AREAS) return { ...bodies, kind: "parts" };
  return { ...label(geometries, true), kind: "faces" };
}

function label(geometries, byCrease) {
  const ids = [];
  const stats = [];
  for (const g of geometries) {
    const p = g.attributes.position.array;
    const n = p.length / 9;
    const parent = Uint32Array.from({ length: n }, (_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    const normal = new Float32Array(n * 3);
    const area = new Float32Array(n);
    for (let t = 0; t < n; t++) {
      const o = t * 9;
      const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2];
      const vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const len = Math.hypot(x, y, z) || 1;
      normal.set([x / len, y / len, z / len], t * 3);
      area[t] = len / 2;
    }
    const edges = new Map();
    const key = (i) => `${Math.round(p[i] * 500)},${Math.round(p[i + 1] * 500)},${Math.round(p[i + 2] * 500)}`;
    for (let t = 0; t < n; t++) {
      const k = [key(t * 9), key(t * 9 + 3), key(t * 9 + 6)];
      for (let e = 0; e < 3; e++) {
        const a = k[e], b = k[(e + 1) % 3];
        const id = a < b ? `${a}|${b}` : `${b}|${a}`;
        const other = edges.get(id);
        if (other === undefined) edges.set(id, t);
        else {
          const i = other * 3, j = t * 3;
          const dot = normal[i] * normal[j] + normal[i + 1] * normal[j + 1] + normal[i + 2] * normal[j + 2];
          if (!byCrease || dot > CREASE) parent[find(t)] = find(other);
        }
      }
    }
    const out = new Uint16Array(n);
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
  const twins = stats.map((s) =>
    stats.flatMap((o, i) => (o.triangles === s.triangles && Math.abs(o.area - s.area) < s.area * 0.002 ? [i] : [])),
  );
  return { ids, count: stats.length, twins };
}
