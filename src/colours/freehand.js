// Free painting: colours that ignore the model's own parts and edges. Claude
// answers with a list of paint steps (cloudflare/colour.js); this works out the
// colour of any point on the surface from them, and cuts each triangle finely
// enough to follow the paint. The cuts are the slicer's own way of painting
// (paint_color holds a tree of splits), so the shape itself is never touched.
//
// Steps are laid on in order, later over earlier. Each can be kept to some of
// the numbered areas with `areas`:
//   { fill, areas }                          whole areas
//   { stripes: { along, width, gap, wavy } } bands across a direction, in mm
//   { spots: { size, gap } }                 blotches of about this size, in mm
//   { band: { along, from, to } }            from-to as shares (0-1) of the model
//   { draw: { view, path, line, through } }  an SVG path on one of the six pictures;
//                                            `through` also paints what's behind
// plus `colour`, and optionally `within: { view: path }` to keep a step inside
// an outline on other pictures too (say a beak, drawn from the side, to its
// place in the front picture). No three.js or DOM here: `mask` turns a path into pixels.

export const VIEWS = {
  front: { right: [1, 0, 0], up: [0, 0, 1], to: [0, -1, 0] },
  back: { right: [-1, 0, 0], up: [0, 0, 1], to: [0, 1, 0] },
  left: { right: [0, -1, 0], up: [0, 0, 1], to: [-1, 0, 0] },
  right: { right: [0, 1, 0], up: [0, 0, 1], to: [1, 0, 0] },
  top: { right: [1, 0, 0], up: [0, 1, 0], to: [0, 0, 1] },
  bottom: { right: [-1, 0, 0], up: [0, 1, 0], to: [0, 0, -1] },
};
export const UNITS = 1000; // pictures are 1000 x 1000 units, whatever their pixels
const DEPTH = 512;
const FACING = 0.12; // surfaces nearly edge-on to a drawing don't take it
const SQUARER = 0.75;
const MAX_LEAVES = 1_500_000;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The square every picture shows: the model's middle, and half its side in mm.
export function frameOf(positions) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of positions) for (let i = 0; i < p.length; i++) {
    const k = i % 3;
    if (p[i] < lo[k]) lo[k] = p[i];
    if (p[i] > hi[k]) hi[k] = p[i];
  }
  return { lo, hi, centre: lo.map((v, k) => (v + hi[k]) / 2), half: (Math.max(...hi.map((v, k) => v - lo[k])) / 2) * 1.04 };
}

// How near the surface is to the viewer at each pixel of a view.
function depthMap(positions, view, frame) {
  const near = new Float32Array(DEPTH * DEPTH).fill(-Infinity);
  const s = DEPTH / (2 * frame.half);
  const x = new Float64Array(3), y = new Float64Array(3), z = new Float64Array(3);
  for (const p of positions) {
    for (let t = 0; t < p.length; t += 9) {
      for (let k = 0; k < 3; k++) {
        const d = [p[t + k * 3] - frame.centre[0], p[t + k * 3 + 1] - frame.centre[1], p[t + k * 3 + 2] - frame.centre[2]];
        x[k] = (dot(d, view.right) + frame.half) * s - 0.5;
        y[k] = (frame.half - dot(d, view.up)) * s - 0.5;
        z[k] = dot(d, view.to);
      }
      const det = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
      if (Math.abs(det) < 1e-9) continue;
      const y1 = Math.min(DEPTH - 1, Math.floor(Math.max(...y))), x1 = Math.min(DEPTH - 1, Math.floor(Math.max(...x)));
      const x0 = Math.max(0, Math.ceil(Math.min(...x)));
      for (let j = Math.max(0, Math.ceil(Math.min(...y))); j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          const v = ((i - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (j - y[0])) / det;
          const w = ((x[1] - x[0]) * (j - y[0]) - (i - x[0]) * (y[1] - y[0])) / det;
          if (v < -1e-6 || w < -1e-6 || v + w > 1 + 1e-6) continue;
          const d = z[0] + v * (z[1] - z[0]) + w * (z[2] - z[0]);
          if (d > near[j * DEPTH + i]) near[j * DEPTH + i] = d;
        }
      }
    }
  }
  return near;
}

// Smooth noise from -1 to 1, the same every time.
const hash = (x, y, z) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const a = c & 1, b = (c >> 1) & 1, d = c >> 2;
    sum += (hash(i + a, j + b, k + d) / 2147483648 - 1) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2]);
  }
  return sum;
}
function inSpot([x, y, z], size, cell) {
  const i = Math.floor(x / cell), j = Math.floor(y / cell), k = Math.floor(z / cell);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) {
    const h = hash(a, b, c);
    const at = [a, b, c].map((v, n) => (v + 0.2 + (((h >>> (n * 8)) & 255) / 255) * 0.6) * cell);
    const r = (size / 2) * (0.7 + (((h >>> 24) & 255) / 255) * 0.6);
    if ((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2 < r * r) return true;
  }
  return false;
}

// `steps` as above. mask(path, line) -> Uint8Array of side² (1 = painted).
// Returns colourAt(point, normal, area) and, for whole triangles, plain(area):
// the one colour of an area nothing but fills has touched, or null.
export function painter({ base, steps, positions, mask, scale = 1 }) {
  const frame = frameOf(positions);
  // A drawing lands on what can be seen in its picture. Where two pictures show
  // the same spot, only the one that sees it squarely counts, so a drawing
  // doesn't smear down the sides.
  const drawn = [...new Set(steps.flatMap((s) => (s.draw && !s.draw.through ? [s.draw.view] : [])))];
  const depths = Object.fromEntries(drawn.map((v) => [v, depthMap(positions, VIEWS[v], frame)]));
  const pixel = ({ u, v }, n) => Math.min(n - 1, Math.max(0, Math.floor(v * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(u * n)));
  const place = (name, p) => {
    const view = VIEWS[name];
    const d = [p[0] - frame.centre[0], p[1] - frame.centre[1], p[2] - frame.centre[2]];
    return { depth: dot(d, view.to), u: (dot(d, view.right) / frame.half + 1) / 2, v: (1 - dot(d, view.up) / frame.half) / 2 };
  };
  const inside = (name, path, line) => {
    const px = mask(path, line);
    const side = Math.sqrt(px.length);
    return (at) => px[pixel(at, side)] === 1;
  };
  const sees = (name, p, n) => {
    const facing = dot(n, VIEWS[name].to);
    if (facing < FACING) return null;
    const at = { facing, ...place(name, p) };
    return at.depth > depths[name][pixel(at, DEPTH)] - (frame.half * 0.012) / facing ? at : null;
  };
  const tests = steps.map((s) => {
    const only = s.areas?.length ? new Set(s.areas) : null;
    let hit = () => true;
    if (s.stripes || s.band) {
      const { along, width, gap, wavy = 0, from, to } = s.stripes ?? s.band;
      const len = Math.hypot(...along) || 1;
      const dir = along.map((v) => v / len);
      if (s.stripes) {
        const pitch = (width + gap) / scale, w = width / scale;
        hit = (p) => {
          let d = dot(p, dir);
          if (wavy) d += noise(p[0] / pitch / 1.5, p[1] / pitch / 1.5, p[2] / pitch / 1.5) * wavy * pitch;
          return ((d % pitch) + pitch) % pitch < w;
        };
      } else {
        const ends = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => dot([0, 1, 2].map((k) => (c & (1 << k) ? frame.hi : frame.lo)[k]), dir));
        const low = Math.min(...ends), span = Math.max(...ends) - low;
        hit = (p) => {
          const d = (dot(p, dir) - low) / span;
          return d >= from && d <= to;
        };
      }
    } else if (s.spots) {
      const size = s.spots.size / scale;
      hit = (p) => inSpot(p, size, size + s.spots.gap / scale);
    } else if (s.draw) {
      const drew = inside(s.draw.view, s.draw.path, s.draw.line);
      hit = s.draw.through ? (p) => drew(place(s.draw.view, p)) : (p, n) => {
        const seen = sees(s.draw.view, p, n);
        if (!seen) return false;
        for (const other of drawn) if (other !== s.draw.view && dot(n, VIEWS[other].to) * SQUARER > seen.facing && sees(other, p, n)) return false;
        return drew(seen);
      };
    }
    const limits = Object.entries(s.within ?? {}).map(([name, path]) => [name, inside(name, path)]);
    if (limits.length) {
      const painted = hit;
      hit = (p, n) => limits.every(([name, ok]) => ok(place(name, p))) && painted(p, n);
    }
    return { only, hit, colour: s.colour, whole: !!s.fill };
  }).reverse();
  return {
    colourAt(p, n, area) {
      for (const t of tests) if ((!t.only || t.only.has(area)) && t.hit(p, n)) return t.colour;
      return base;
    },
    plain(area) {
      for (const t of tests) if (!t.only || t.only.has(area)) return t.whole ? t.colour : null;
      return base;
    },
  };
}

// Cuts one model's triangles along the paint. `colours` lists the filaments in
// order (filament 1 first), `edge` is how finely to follow it, in mm.
// Returns { codes: paint_color of each triangle, p, c, of }, where p and c are
// the cut-up triangles and their colour numbers, for showing it on screen, and
// `of` says which triangle each was cut from.
export function cutToPaint({ position, areaOf, paint, colours, edge = 0.4, scale = 1, limit = MAX_LEAVES }) {
  for (let fine = edge / scale; ; fine *= 1.6) {
    const done = cut(position, areaOf, paint, colours, fine, limit);
    if (done) return done;
  }
}

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const HEX = "0123456789ABCDEF";
// Filament 1 is the object's own, so it's written as unpainted.
const LEAF = ["0", "8", "C0", "C1"];

function cut(position, areaOf, paint, colours, fine, limit) {
  const numberOf = new Map(colours.map((k, i) => [k, i]));
  const n = position.length / 9;
  const codes = new Array(n);
  let p = new Float32Array(Math.max(9 * 1024, position.length * 2)), c = new Uint8Array(p.length / 9), of = new Uint32Array(p.length / 9);
  let t = 0;
  let leaves = 0;
  const coarse = (fine * 3.5) ** 2, least = fine * fine;
  const put = (a, b, d, colour) => {
    if (leaves * 9 + 9 > p.length) {
      const q = new Float32Array(p.length * 2), e = new Uint8Array(c.length * 2), o = new Uint32Array(c.length * 2);
      q.set(p);
      e.set(c);
      o.set(of);
      [p, c, of] = [q, e, o];
    }
    p.set(a, leaves * 9);
    p.set(b, leaves * 9 + 3);
    p.set(d, leaves * 9 + 6);
    of[leaves] = t;
    c[leaves++] = colour;
  };
  let normal, area;
  const at = (q) => numberOf.get(paint.colourAt(q, normal, area)) ?? 0;
  // Returns the colour if it's all one, or the tree, written first digit first.
  const walk = (a, b, d) => {
    const ab = dist2(a, b), bd = dist2(b, d), da = dist2(d, a), most = Math.max(ab, bd, da);
    const centre = [(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3, (a[2] + b[2] + d[2]) / 3];
    if (most <= least) return leaf(a, b, d, at(centre));
    if (most <= coarse) {
      const one = at(centre);
      // Just inside the corners and edges, so a neighbour's colour isn't read.
      const same = [a, b, d, mid(a, b), mid(b, d), mid(d, a)].every((q) => at([0, 1, 2].map((k) => q[k] * 0.98 + centre[k] * 0.02)) === one);
      if (same) return leaf(a, b, d, one);
    }
    // Only the long sides are cut, so slivers don't turn into thousands.
    const long = [bd > most / 4, da > most / 4, ab > most / 4]; // the side across from each corner
    const count = long.filter(Boolean).length;
    const v = [a, b, d];
    const from = leaves;
    let kids, odd = 0;
    if (count === 3) {
      const m = [mid(a, b), mid(b, d), mid(d, a)];
      kids = [[a, m[0], m[2]], [m[0], b, m[1]], [m[1], d, m[2]], [m[0], m[1], m[2]]];
    } else {
      odd = count === 1 ? long.indexOf(true) : long.indexOf(false);
      const [x, y, z] = [v[odd], v[(odd + 1) % 3], v[(odd + 2) % 3]];
      if (count === 1) {
        const m = mid(y, z);
        kids = [[x, y, m], [m, z, x]];
      } else {
        const m = mid(x, y), o = mid(z, x);
        kids = [[x, m, o], [m, y, o], [y, z, o]];
      }
    }
    const trees = kids.map((k) => walk(...k));
    if (typeof trees[0] === "number" && trees.every((t) => t === trees[0])) {
      leaves = from;
      return leaf(a, b, d, trees[0]);
    }
    return HEX[(odd << 2) | count] + trees.reverse().map((t) => (typeof t === "number" ? LEAF[t] : t)).join("");
  };
  const leaf = (a, b, d, colour) => (put(a, b, d, colour), colour);
  for (; t < n; t++) {
    const v = [0, 1, 2].map((k) => [position[t * 9 + k * 3], position[t * 9 + k * 3 + 1], position[t * 9 + k * 3 + 2]]);
    const [a, b, d] = v;
    area = areaOf(t);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...normal);
    const plain = len < 1e-12 ? paint.plain(area) ?? colours[0] : paint.plain(area);
    normal = normal.map((x) => x / (len || 1));
    const tree = plain !== null ? leaf(a, b, d, numberOf.get(plain) ?? 0) : walk(a, b, d);
    codes[t] = [...(typeof tree === "number" ? LEAF[tree] : tree)].reverse().join("").replace(/^0$/, "");
    if (leaves > limit) return null;
  }
  return { codes, p: p.slice(0, leaves * 9), c: c.slice(0, leaves), of: of.slice(0, leaves) };
}
