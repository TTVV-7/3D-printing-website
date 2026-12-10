// The presets library: parts and holes that are fiddly to model by hand,
// each a few numbers and dropped on a face or the bed. Every preset is built
// in its own frame, Z out of the face it sits on (up, on the bed), and
// evaluate.js puts it in place and joins, cuts or adds it as a body.
//
// Clearances: holes and nuts grow by the design's print clearance (0.2 mm a
// side by default, the `clearance` in the doc), or a preset's own; pins,
// pegs and bolts are made at their true size. These are starting values to
// check with a test print on the printer that will make the part.

import { METRIC, METRIC_SIZES, isoThread, printableThread, threadSolid } from "./threads.js";
import { common, cut, cylinder, lathe, prism, regularPolygon, unite } from "./solids.js";
import { LETTERING } from "./lettering.js";
import { GRIDFINITY } from "./gridfinity.js";

// How far a cutter reaches above the face it's cut into, so the cut is clean.
const EPS = 0.05;

// CNC Kitchen's heat-set inserts (their "Dimensions & Design Guidelines"
// sheet): insert length and the hole to print for it. Holes deeper than the
// insert by 1 mm.
export const INSERTS = {
  M2: { length: 3, hole: 3.2 },
  "M2.5": { length: 4, hole: 4 },
  M3: { length: 5.7, hole: 4 },
  M4: { length: 8.1, hole: 5.7 },
  M5: { length: 9.5, hole: 6.5 },
  M6: { length: 12.7, hole: 8.1 },
  M8: { length: 12.7, hole: 9.7 },
};

const sizes = (list) => list.map((s) => [s, s]);
const fmt = (v) => `${Math.round(v * 100) / 100}`;

// A cone that chamfers a hole's mouth at the face (z = 0), 45°, from radius
// r out to r + c, reaching EPS above the face.
function mouth(ctx, r, c, key = "chamfer") {
  return lathe(ctx, [[0, -c - 0.01], [r, -c - 0.01], [r, -c], [r + c + EPS, EPS], [0, EPS]], [null, key, key, "mouth-top", null]);
}

// The parameters each preset takes, for the inspector:
//   { key, label, type: 'mm' | 'number' | 'select' | 'segmented' | 'fit' |
//     'text' | 'font' | 'bool', min, max, step, options, hint, when }
// 'fit' is a clearance: empty means the design's. `when(params, { onFace })`
// hides one that doesn't apply. The lettering presets (lettering.js) come
// first, and say a little more: the fonts they need and the bodies they make.
export const PRESETS = {
  ...LETTERING,
  dowel: {
    name: "Dowel",
    group: "Dowels",
    blurb: "A pin, a peg on a face, or the hole a pin fits.",
    modes: { pin: "new", peg: "join", hole: "cut" },
    defaults: { style: "hole", diameter: 6, length: 12, chamfer: 0.5, fit: null },
    params: [
      { key: "style", label: "Make", type: "select", options: [["hole", "Hole for a dowel"], ["peg", "Peg on the face"], ["pin", "Loose pin"]] },
      { key: "diameter", label: "Diameter", type: "mm", min: 2, max: 30, step: 0.5 },
      { key: "length", label: "Length or depth", type: "mm", min: 1, max: 200, step: 0.5 },
      { key: "chamfer", label: "Chamfer", type: "mm", min: 0, max: 3, step: 0.1 },
      { key: "fit", label: "Hole clearance a side", type: "fit", min: 0, max: 1, step: 0.05, when: (p) => p.style === "hole" },
    ],
    describe: (p, c) => (p.style === "hole"
      ? `${fmt(p.diameter)} mm dowel hole, ${fmt(p.length)} mm deep (${fmt(p.fit ?? c)} mm clearance)`
      : `${fmt(p.diameter)} × ${fmt(p.length)} mm dowel ${p.style}`),
    build(ctx, p) {
      const r = p.diameter / 2;
      const ch = Math.min(p.chamfer, r * 0.5, p.length / 3);
      const L = p.length;
      if (p.style === "pin") {
        return lathe(ctx, [[0, 0], [r - ch, 0], [r, ch], [r, L - ch], [r - ch, L], [0, L]], ["bottom", "chamfer", "side", "top-chamfer", "top", null]);
      }
      if (p.style === "peg") {
        return lathe(ctx, [[0, -0.1], [r, -0.1], [r, L - ch], [r - ch, L], [0, L]], ["base", "side", "chamfer", "top", null]);
      }
      const g = p.fit ?? ctx.clearance;
      const R = r + g;
      const depth = L + g;
      const hole = lathe(ctx, [[0, -depth], [R, -depth], [R, 0], [R, EPS], [0, EPS]], ["floor", "wall", "wall", "top", null]);
      return ch > 0 ? unite(hole, mouth(ctx, R, ch)) : hole;
    },
  },

  bolt: {
    name: "Bolt",
    group: "Threads",
    blurb: "An ISO metric bolt or threaded rod, printed standing on its head.",
    modes: { any: "new" },
    defaults: { size: "M8", length: 20, head: "hex", fit: 0 },
    params: [
      { key: "size", label: "Size", type: "select", options: sizes(METRIC_SIZES) },
      { key: "length", label: "Length under the head", type: "mm", min: 3, max: 200, step: 1 },
      { key: "head", label: "Head", type: "select", options: [["hex", "Hex"], ["socket", "Socket cap"], ["none", "None (threaded rod)"]] },
      { key: "fit", label: "Shrink the thread by", type: "mm", min: 0, max: 0.4, step: 0.05, hint: "0 prints the true size; add a little if it binds in a steel nut" },
    ],
    describe: (p) => `${p.size} × ${METRIC[p.size].pitch} ${p.head === "none" ? "threaded rod" : "bolt"}, ${fmt(p.length)} mm${p.head === "socket" ? ", socket cap" : p.head === "hex" ? ", hex head" : ""}`,
    build(ctx, p) {
      const m = METRIC[p.size] ?? METRIC.M8;
      const spec = isoThread(m.d, m.pitch);
      const shrink = -(p.fit ?? 0);
      const head = p.head === "socket" ? m.socket.k : p.head === "hex" ? m.hex.k : 0;
      const z0 = head, z1 = head + p.length;
      const rMaj = m.d / 2 + shrink, rMin = rMaj - spec.depth;
      const thread = threadSolid(ctx.wasm, spec, { z0: z0 - 1, z1, offset: shrink, ids: { thread: ctx.id("thread"), end: ctx.id("thread-end") } });
      // Cut to length, the tip chamfered at 45° down past the root so the
      // thread starts cleanly (and the head end too on a rod).
      const R = rMaj + 1, tip = rMin - 0.2;
      const clip = p.head === "none"
        ? lathe(ctx, [[0, z0], [tip, z0], [R, z0 + (R - tip)], [R, z1 - (R - tip)], [tip, z1], [0, z1]], ["end", "start-chamfer", "shank", "tip-chamfer", "tip", null])
        : lathe(ctx, [[0, z0], [R, z0], [R, z1 - (R - tip)], [tip, z1], [0, z1]], ["end", "shank", "tip-chamfer", "tip", null]);
      let bolt = common(thread, clip);
      if (p.head === "hex") {
        const s = m.hex.s;
        const hex = prism(ctx, regularPolygon(s, 6), 0, head + 0.01, { top: "head-under", bottom: "head-top", side: "head-side" });
        // The head's corners chamfered 30°, as a real bolt's.
        const rc = s / Math.sqrt(3) + 0.2, rw = 0.95 * (s / 2);
        const cone = lathe(ctx, [[0, 0], [rw, 0], [rc, (rc - rw) * Math.tan(Math.PI / 6)], [rc, head + 1], [0, head + 1]], ["head-top", "head-chamfer", "head-side", null, null]);
        bolt = unite(bolt, common(hex, cone));
      } else if (p.head === "socket") {
        const { dk, s, t } = m.socket;
        const c = Math.min(0.5, head / 6);
        const cap = lathe(ctx, [[0, 0], [dk / 2 - c, 0], [dk / 2, c], [dk / 2, head + 0.01], [0, head + 0.01]], ["head-top", "head-chamfer", "head-side", "head-under", null]);
        const key = prism(ctx, regularPolygon(s + 0.1, 6), -EPS, t, { top: "socket-floor", bottom: "socket-mouth", side: "socket-side" });
        bolt = unite(bolt, cut(cap, key));
      }
      return bolt;
    },
  },

  nut: {
    name: "Nut",
    group: "Threads",
    blurb: "An ISO metric hex nut, its thread grown by the clearance.",
    modes: { any: "new" },
    defaults: { size: "M8", height: null, fit: null },
    params: [
      { key: "size", label: "Size", type: "select", options: sizes(METRIC_SIZES) },
      { key: "height", label: "Height", type: "mm", min: 2, max: 40, step: 0.5, placeholder: (p) => fmt(METRIC[p.size].nut.m) },
      { key: "fit", label: "Thread clearance", type: "fit", min: 0, max: 0.5, step: 0.05 },
    ],
    describe: (p, c) => `${p.size} nut (${fmt(p.fit ?? c)} mm thread clearance)`,
    build(ctx, p) {
      const m = METRIC[p.size] ?? METRIC.M8;
      const g = p.fit ?? ctx.clearance;
      const H = p.height ?? m.nut.m;
      const s = m.nut.s;
      const body = prism(ctx, regularPolygon(s, 6), 0, H, { top: "top", bottom: "bottom", side: "side" });
      const rc = s / Math.sqrt(3) + 0.2, rw = 0.95 * (s / 2), dz = (rc - rw) * Math.tan(Math.PI / 6);
      const cone = lathe(ctx, [[0, 0], [rw, 0], [rc, dz], [rc, H - dz], [rw, H], [0, H]], ["bottom", "chamfer", "side", "top-chamfer", "top", null]);
      const nut = common(body, cone);
      return cut(nut, threadCutter(ctx, m, g, -1, H + 1, { mouths: [0, H] }));
    },
  },

  "nut-trap": {
    name: "Nut trap",
    group: "Threads",
    blurb: "A hex pocket that holds a steel nut, with the hole for its bolt.",
    modes: { any: "cut" },
    defaults: { size: "M3", depth: null, hole: 10, rot: 0, fit: null },
    params: [
      { key: "size", label: "Size", type: "select", options: sizes(METRIC_SIZES) },
      { key: "depth", label: "Pocket depth", type: "mm", min: 1, max: 30, step: 0.1, placeholder: (p, c) => fmt(METRIC[p.size].nut.m + (p.fit ?? c)) },
      { key: "hole", label: "Bolt hole depth past it", type: "mm", min: 0, max: 200, step: 1 },
      { key: "rot", label: "Turn", type: "number", min: 0, max: 60, step: 5, unit: "°" },
      { key: "fit", label: "Clearance a side", type: "fit", min: 0, max: 0.5, step: 0.05 },
    ],
    describe: (p, c) => `${p.size} nut trap (${fmt(p.fit ?? c)} mm clearance)`,
    build(ctx, p) {
      const m = METRIC[p.size] ?? METRIC.M3;
      const g = p.fit ?? ctx.clearance;
      const depth = p.depth ?? m.nut.m + g;
      const pocket = prism(ctx, regularPolygon(m.nut.s + 2 * g, 6, p.rot ?? 0), -depth, EPS, { top: "mouth", bottom: "floor", side: "side" });
      if (!(p.hole > 0)) return pocket;
      const hole = cylinder(ctx, clearanceHole(m, g) / 2, -depth - p.hole, -depth + 0.01, { keys: { top: "floor", bottom: "hole-floor", side: "hole" } });
      return unite(pocket, hole);
    },
  },

  "tapped-hole": {
    name: "Threaded hole",
    group: "Threads",
    blurb: "A printed ISO thread for a bolt to screw into. M6 and up print best.",
    modes: { any: "cut" },
    defaults: { size: "M8", depth: 12, fit: null },
    params: [
      { key: "size", label: "Size", type: "select", options: sizes(METRIC_SIZES) },
      { key: "depth", label: "Depth", type: "mm", min: 1, max: 200, step: 0.5 },
      { key: "fit", label: "Thread clearance", type: "fit", min: 0, max: 0.5, step: 0.05 },
    ],
    hint: (p) => (METRIC[p.size]?.d < 6 ? "Threads this fine print poorly: a heat-set insert hole holds better." : null),
    describe: (p, c) => `${p.size} threaded hole, ${fmt(p.depth)} mm deep (${fmt(p.fit ?? c)} mm clearance)`,
    build(ctx, p) {
      const m = METRIC[p.size] ?? METRIC.M8;
      const g = p.fit ?? ctx.clearance;
      return threadCutter(ctx, m, g, -p.depth, EPS, { mouths: [0] });
    },
  },

  insert: {
    name: "Heat-set insert hole",
    group: "Threads",
    blurb: "The hole for a brass heat-set insert (CNC Kitchen sizes).",
    modes: { any: "cut" },
    defaults: { size: "M3", depth: null, adjust: 0 },
    params: [
      { key: "size", label: "Insert", type: "select", options: sizes(Object.keys(INSERTS)) },
      { key: "depth", label: "Depth", type: "mm", min: 1, max: 60, step: 0.1, placeholder: (p) => fmt((INSERTS[p.size]?.length ?? 5.7) + 1) },
      { key: "adjust", label: "Widen the hole by", type: "mm", min: -0.4, max: 0.6, step: 0.05, hint: "Printed holes often come out small; widen after a test fit" },
    ],
    describe: (p) => {
      const ins = INSERTS[p.size] ?? INSERTS.M3;
      return `${p.size} heat-set insert hole (Ø${fmt(ins.hole + (p.adjust ?? 0))} × ${fmt(p.depth ?? ins.length + 1)} mm)`;
    },
    build(ctx, p) {
      const ins = INSERTS[p.size] ?? INSERTS.M3;
      const r = (ins.hole + (p.adjust ?? 0)) / 2;
      const depth = p.depth ?? ins.length + 1;
      return unite(cylinder(ctx, r, -depth, EPS, { keys: { top: "top", bottom: "floor", side: "wall" } }), mouth(ctx, r, 0.3));
    },
  },

  hole: {
    name: "Hole",
    group: "Holes",
    blurb: "A hole of any size: a set depth or right through, with a drill point, counterbore or countersink.",
    modes: { any: "cut" },
    defaults: { diameter: 5, through: true, depth: 10, tip: "flat", head: "none", boreDiameter: 9, boreDepth: 3, sinkDiameter: 10, sinkAngle: "90" },
    params: [
      { key: "diameter", label: "Diameter", type: "mm", min: 0.5, max: 200, step: 0.5, chips: [3, 4, 5, 6, 8, 10] },
      { key: "through", label: "Right through", type: "bool", hint: "As deep as the part is behind the face", when: (p, at) => at.onFace },
      { key: "depth", label: "Depth", type: "mm", min: 0.2, max: 300, step: 0.5, when: (p, at) => !(at.onFace && p.through) },
      { key: "tip", label: "Bottom", type: "segmented", options: [["flat", "Flat"], ["drill", "Drill point"]], when: (p, at) => !(at.onFace && p.through) },
      { key: "head", label: "At the face", type: "segmented", options: [["none", "Plain"], ["counterbore", "Counterbore"], ["countersink", "Countersink"]] },
      { key: "boreDiameter", label: "Counterbore diameter", type: "mm", min: 1, max: 250, step: 0.5, when: (p) => p.head === "counterbore" },
      { key: "boreDepth", label: "Counterbore depth", type: "mm", min: 0.2, max: 100, step: 0.2, when: (p) => p.head === "counterbore" },
      { key: "sinkDiameter", label: "Countersink diameter", type: "mm", min: 1, max: 250, step: 0.5, when: (p) => p.head === "countersink" },
      { key: "sinkAngle", label: "Countersink angle", type: "segmented", options: [["82", "82°"], ["90", "90°"], ["100", "100°"]], when: (p) => p.head === "countersink" },
    ],
    describe: (p) => `Ø${fmt(p.diameter)} hole, ${p.through ? "right through" : `${fmt(p.depth)} mm deep`}${p.head === "counterbore" ? `, counterbored Ø${fmt(p.boreDiameter)}` : p.head === "countersink" ? `, countersunk Ø${fmt(p.sinkDiameter)}` : ""}`,
    build(ctx, p) {
      const r = Math.max(0.25, Number(p.diameter) / 2 || 2.5);
      // Right through: as far as the part goes behind the face, and a bit.
      const reach = p.through ? ctx.reach?.() : null;
      const through = Number.isFinite(reach) && reach > 0;
      const depth = through ? reach + 1 : Math.max(0.2, Number(p.depth) || 10);
      let hole;
      if (!through && p.tip === "drill") {
        // A twist drill's 118° point.
        const tip = r / Math.tan((59 * Math.PI) / 180);
        hole = lathe(ctx, [[0, -depth - tip], [r, -depth], [r, EPS], [0, EPS]], ["tip", "wall", "top", null]);
      } else hole = cylinder(ctx, r, -depth, EPS, { keys: { top: "top", bottom: "floor", side: "wall" } });
      if (p.head === "counterbore") {
        const rb = Math.max(r + 0.2, Number(p.boreDiameter) / 2 || r * 1.8);
        const bd = Math.min(depth, Math.max(0.2, Number(p.boreDepth) || 3));
        return unite(hole, cylinder(ctx, rb, -bd, EPS, { keys: { top: "top", bottom: "bore-floor", side: "bore" } }));
      }
      if (p.head === "countersink") {
        const rk = Math.max(r + 0.2, Number(p.sinkDiameter) / 2 || r * 2);
        const half = ((Number(p.sinkAngle) || 90) / 2) * (Math.PI / 180);
        const kd = Math.min(depth, (rk - r) / Math.tan(half));
        const rTop = r + (kd + EPS) * Math.tan(half);
        return unite(hole, lathe(ctx, [[0, -kd - 0.01], [r, -kd - 0.01], [r, -kd], [rTop, EPS], [0, EPS]], [null, "wall", "countersink", "top", null]));
      }
      return hole;
    },
  },

  "screw-hole": {
    name: "Screw hole",
    group: "Holes",
    blurb: "A clearance hole for a metric screw, plain, counterbored or countersunk.",
    modes: { any: "cut" },
    defaults: { size: "M3", depth: 10, head: "countersink", fit: null },
    params: [
      { key: "size", label: "Size", type: "select", options: sizes(METRIC_SIZES) },
      { key: "depth", label: "Depth", type: "mm", min: 1, max: 200, step: 0.5 },
      { key: "head", label: "Head", type: "select", options: [["countersink", "Countersunk (flat head)"], ["counterbore", "Counterbored (socket cap)"], ["none", "Plain"]] },
      { key: "fit", label: "Clearance a side", type: "fit", min: 0, max: 0.5, step: 0.05 },
    ],
    describe: (p) => `${p.size} ${p.head === "countersink" ? "countersunk" : p.head === "counterbore" ? "counterbored" : "clearance"} screw hole, ${fmt(p.depth)} mm deep`,
    build(ctx, p) {
      const m = METRIC[p.size] ?? METRIC.M3;
      const g = p.fit ?? ctx.clearance;
      const r = clearanceHole(m, g) / 2;
      const hole = cylinder(ctx, r, -p.depth, EPS, { keys: { top: "top", bottom: "floor", side: "wall" } });
      if (p.head === "counterbore") {
        const rb = m.socket.dk / 2 + g + 0.3;
        const depth = Math.min(p.depth, m.socket.k + 0.3);
        return unite(hole, cylinder(ctx, rb, -depth, EPS, { keys: { top: "top", bottom: "bore-floor", side: "bore" } }));
      }
      if (p.head === "countersink") {
        // ISO 10642 heads are up to 2.24 d across, under a 90° cone.
        const rk = (2.24 * m.d) / 2 + g;
        const depth = Math.min(p.depth, rk - r);
        const sink = lathe(ctx, [[0, -depth - 0.01], [r, -depth - 0.01], [r, -depth], [rk + EPS, EPS], [0, EPS]], [null, "wall", "countersink", "top", null]);
        return unite(hole, sink);
      }
      return hole;
    },
  },

  magnet: {
    name: "Magnet pocket",
    group: "Holes",
    blurb: "A round pocket for a disc magnet, a snug fit to glue or press in.",
    modes: { any: "cut" },
    defaults: { diameter: 6, thickness: 3, fit: 0.1 },
    params: [
      { key: "diameter", label: "Magnet diameter", type: "mm", min: 2, max: 50, step: 0.5, chips: [6, 8, 10, 12] },
      { key: "thickness", label: "Magnet thickness", type: "mm", min: 0.5, max: 20, step: 0.5, chips: [2, 3, 5] },
      { key: "fit", label: "Clearance a side", type: "mm", min: 0, max: 0.5, step: 0.05 },
    ],
    describe: (p) => `${fmt(p.diameter)} × ${fmt(p.thickness)} mm magnet pocket`,
    build(ctx, p) {
      const g = p.fit ?? 0.1;
      return cylinder(ctx, p.diameter / 2 + g, -(p.thickness + g), EPS, { keys: { top: "top", bottom: "floor", side: "wall" } });
    },
  },

  jar: {
    name: "Jar",
    group: "Containers",
    blurb: "A round jar with a screw thread on its neck. Add its lid next.",
    modes: { any: "new" },
    defaults: { diameter: 50, height: 60, wall: 2, floor: 2, pitch: 3, threadLength: 10, fit: null },
    params: [
      { key: "diameter", label: "Outside diameter", type: "mm", min: 20, max: 250, step: 1 },
      { key: "height", label: "Height", type: "mm", min: 15, max: 250, step: 1 },
      { key: "wall", label: "Wall", type: "mm", min: 1.2, max: 6, step: 0.1 },
      { key: "floor", label: "Floor", type: "mm", min: 1, max: 10, step: 0.1 },
      { key: "pitch", label: "Thread pitch", type: "mm", min: 2, max: 8, step: 0.5 },
      { key: "threadLength", label: "Thread length", type: "mm", min: 4, max: 40, step: 1 },
      { key: "fit", label: "Thread clearance", type: "fit", min: 0, max: 0.6, step: 0.05 },
    ],
    describe: (p) => `Jar Ø${fmt(p.diameter)} × ${fmt(p.height)} mm, ${fmt(p.pitch)} mm thread`,
    build(ctx, p) {
      const g = p.fit ?? ctx.clearance;
      const R = p.diameter / 2, H = p.height, TL = Math.min(p.threadLength, H - p.floor - 3);
      const zN = H - TL;
      const rM = R - p.wall - g;
      const spec = printableThread(2 * rM, p.pitch);
      const rm = rM - spec.depth;
      const body = lathe(ctx, [[0, 0], [R - 0.5, 0], [R, 0.5], [R, zN], [0, zN]], ["bottom", "bottom-chamfer", "side", "shoulder", null]);
      const thread = threadSolid(ctx.wasm, spec, { z0: zN - 1, z1: H, ids: { thread: ctx.id("thread"), end: ctx.id("thread-end") } });
      const Rc = rM + 1, tip = rm - 0.3;
      const clip = lathe(ctx, [[0, zN - 0.5], [Rc, zN - 0.5], [Rc, H - (Rc - tip)], [tip, H], [0, H]], [null, "neck", "lip-chamfer", "rim", null]);
      const rb = R - p.wall, rn = Math.max(1, rm - p.wall);
      const cavity = lathe(ctx, [[0, p.floor], [rb, p.floor], [rb, zN - (rb - rn)], [rn, zN], [rn, H + 1], [0, H + 1]], ["inside-floor", "inside", "inside-shoulder", "inside-neck", null, null]);
      return cut(unite(body, common(thread, clip)), cavity);
    },
  },

  gridfinity: GRIDFINITY,

  cap: {
    name: "Jar lid",
    group: "Containers",
    blurb: "The screw lid for a jar of the same diameter, pitch and thread length.",
    modes: { any: "new" },
    defaults: { diameter: 50, top: 2, wall: 2, pitch: 3, threadLength: 10, fit: null },
    params: [
      { key: "diameter", label: "Outside diameter", type: "mm", min: 20, max: 250, step: 1 },
      { key: "top", label: "Top", type: "mm", min: 1, max: 10, step: 0.1 },
      { key: "wall", label: "Wall", type: "mm", min: 1.2, max: 6, step: 0.1 },
      { key: "pitch", label: "Thread pitch", type: "mm", min: 2, max: 8, step: 0.5 },
      { key: "threadLength", label: "Thread length", type: "mm", min: 4, max: 40, step: 1 },
      { key: "fit", label: "Thread clearance", type: "fit", min: 0, max: 0.6, step: 0.05 },
    ],
    describe: (p) => `Jar lid Ø${fmt(p.diameter)} mm, ${fmt(p.pitch)} mm thread`,
    build(ctx, p) {
      const g = p.fit ?? ctx.clearance;
      const R = p.diameter / 2, top = p.top, TL = p.threadLength;
      const Hc = top + TL + 0.5;
      const rM = R - p.wall - g;
      const spec = printableThread(2 * rM, p.pitch);
      const outer = lathe(ctx, [[0, 0], [R - 0.6, 0], [R, 0.6], [R, Hc], [0, Hc]], ["top", "top-chamfer", "side", "rim", null]);
      // Printed top down: the thread runs from the inside of the top to the rim.
      const thread = threadSolid(ctx.wasm, spec, { z0: top - 1, z1: Hc + 1, offset: g, ids: { thread: ctx.id("thread"), end: ctx.id("thread-end") } });
      const Rc = rM + g + 1;
      const clip = lathe(ctx, [[0, top], [Rc, top], [Rc, Hc + 1], [0, Hc + 1]], ["inside-top", "inside", null, null]);
      const rTop = rM + g + 0.6;
      const lip = lathe(ctx, [[0, Hc - (rTop - rM - g) - 0.01], [rM + g, Hc - (rTop - rM - g) - 0.01], [rTop + 1, Hc + 1], [0, Hc + 1]], [null, "lip-chamfer", null, null]);
      return cut(outer, unite(common(thread, clip), lip));
    },
  },
};

// The groups in the library, in order.
export const PRESET_GROUPS = ["Text & tags", "Dowels", "Threads", "Holes", "Containers"];

// A preset's parameters with its defaults filled in.
export function presetParams(key, params = {}) {
  const def = PRESETS[key];
  return { ...(def?.defaults ?? {}), ...params };
}

// What a preset feature does to the bodies: its own mode for the style
// picked ('new', 'join' or 'cut').
export function presetMode(key, params) {
  const def = PRESETS[key];
  if (!def) return "new";
  return def.modes[params?.style] ?? def.modes.any ?? "new";
}

// The bodies a preset makes besides its main one (an inlay, a keyring's
// letters): [{ key, name, colour, clip }].
export function presetParts(key, params) {
  return PRESETS[key]?.parts?.(presetParams(key, params)) ?? [];
}

// The typefaces a design's lettering needs, so the kernel can load them
// before it builds.
export function fontsNeeded(doc) {
  const keys = new Set();
  for (const f of doc?.features ?? []) {
    if (f.type !== "preset") continue;
    for (const k of PRESETS[f.preset]?.fonts?.(presetParams(f.preset, f.params)) ?? []) if (k) keys.add(k);
  }
  return [...keys];
}

// ISO 273 medium clearance holes, nudged by the clearance beyond 0.2 mm.
function clearanceHole(m, g) {
  return m.clearance + 2 * (g - 0.2);
}

// An internal thread's cutter: the screw grown by g between z0 and z1, with
// 45° mouths at the faces listed (z values).
function threadCutter(ctx, m, g, z0, z1, { mouths = [] } = {}) {
  const spec = isoThread(m.d, m.pitch);
  const thread = threadSolid(ctx.wasm, spec, { z0: z0 - 1, z1: z1 + 1, offset: g, ids: { thread: ctx.id("thread"), end: ctx.id("thread-end") } });
  const R = m.d / 2 + g + 1;
  let cutter = common(thread, lathe(ctx, [[0, z0], [R, z0], [R, z1], [0, z1]], ["floor", "wall", "top", null]));
  const rM = m.d / 2 + g, c = Math.max(0.3, spec.depth * 0.6);
  for (const z of mouths) {
    const up = Math.abs(z - z1) < Math.abs(z - z0) ? 1 : -1; // a mouth near the cutter's top opens upward
    const profile = up > 0
      ? [[0, z - c - 0.01], [rM, z - c - 0.01], [rM, z - c], [rM + c + 1, z + 1], [0, z + 1]]
      : [[0, z - 1], [rM + c + 1, z - 1], [rM, z + c], [rM, z + c + 0.01], [0, z + c + 0.01]];
    cutter = unite(cutter, lathe(ctx, profile, [null, "mouth", "mouth", "mouth", null]));
  }
  return cutter;
}
