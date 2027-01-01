// Revolve: a sketch's closed shapes turned about an axis in the sketch,
// all the way round or part way, as on a lathe (vases, knobs, wheels,
// bottle shapes). The axis is a straight line of the sketch (a line, or a
// side of a rectangle) or one of the sketch's own axes through its origin.
// The shape has to stay on one side of the axis: what crosses it is cut off
// there, with a warning.

import { entityPolyline } from "./sketch.js";
import { segmentsFor } from "./vec.js";

// The straight lines in a sketch that can be an axis: [{ key, a, b, name }].
// key is "x" or "y" for the sketch's own axes, a line's id, or "<rect id>:<side>".
export function axisChoices(entities) {
  const out = [{ key: "y", a: [0, 0], b: [0, 1], name: "Sketch's vertical axis" }, { key: "x", a: [0, 0], b: [1, 0], name: "Sketch's horizontal axis" }];
  let line = 0, rect = 0;
  for (const e of entities ?? []) {
    if (e.kind === "line") {
      if (Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) < 1e-9) continue;
      out.push({ key: e.id, a: e.a, b: e.b, name: `Line ${++line}` });
    } else if (e.kind === "rect") {
      const pts = entityPolyline(e)?.points;
      if (!pts) continue;
      rect++;
      const sides = ["bottom", "right", "top", "left"];
      for (let i = 0; i < 4; i++) out.push({ key: `${e.id}:${i}`, a: pts[i], b: pts[(i + 1) % 4], name: `Rectangle ${rect}, side ${sides[i] ?? i + 1}` });
    }
  }
  return out;
}

const across = (p, a, u) => (p[0] - a[0]) * -u[1] + (p[1] - a[1]) * u[0];

// The axis a revolve would pick by itself: a line the regions lie wholly on
// one side of (touching it is fine), the longest such; else a sketch axis
// they don't cross; else null.
export function defaultAxis(entities, regions) {
  const pts = regions.flatMap((r) => [...r.outer, ...r.holes.flat()]);
  if (!pts.length) return null;
  const oneSide = (c) => {
    const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
    const u = [(c.b[0] - c.a[0]) / len, (c.b[1] - c.a[1]) / len];
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) {
      const d = across(p, c.a, u);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    const tol = 1e-3;
    return (lo > -tol || hi < tol) && hi - lo > tol;
  };
  const choices = axisChoices(entities);
  const lines = choices.filter((c) => c.key !== "x" && c.key !== "y" && oneSide(c));
  lines.sort((p, q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) - Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]));
  if (lines.length) return lines[0].key;
  return choices.find((c) => (c.key === "x" || c.key === "y") && oneSide(c))?.key ?? null;
}

// Builds the solid in the sketch's own coordinates (the sketch plane is
// z = 0). regions: the sketch regions to turn ({ outer, holes }), axis: a
// key from axisChoices, angle in degrees (up to 360). label(kind, key)
// gives a face id: kind "side" with the sketch curve's key, or "start" /
// "end" for the flat ends of a part-way revolve. sideOf(x, y) names the
// sketch curve nearest a point. Returns { solid, warning }.
export function revolveRegions(wasm, labelled, { regions, entities, axis, angle = 360, sideOf, label }) {
  const choice = axisChoices(entities).find((c) => c.key === axis);
  if (!choice) throw new Error("Its axis is gone from the sketch.");
  const deg = Math.max(1, Math.min(360, Number(angle) || 360));
  const len = Math.hypot(choice.b[0] - choice.a[0], choice.b[1] - choice.a[1]);
  const u = [(choice.b[0] - choice.a[0]) / len, (choice.b[1] - choice.a[1]) / len];
  let v = [-u[1], u[0]];
  const p0 = choice.a;
  // Which side of the axis the shape is on (most of it, by area).
  const toAxis = (p) => [(p[0] - p0[0]) * v[0] + (p[1] - p0[1]) * v[1], (p[0] - p0[0]) * u[0] + (p[1] - p0[1]) * u[1]];
  let weight = 0;
  for (const r of regions) for (let i = 0; i < r.outer.length; i++) {
    const [x1, y1] = toAxis(r.outer[i]), [x2, y2] = toAxis(r.outer[(i + 1) % r.outer.length]);
    weight += ((x1 + x2) / 2) * Math.abs(y2 - y1) + 1e-9 * (x1 + x2);
  }
  if (weight < 0) v = [-v[0], -v[1]];
  // A mirror-image map turns the outlines the other way round; turned back,
  // they keep their sense (outlines one way, holes the other).
  const flips = v[0] * u[1] - v[1] * u[0] < 0;
  const ring2 = (ring) => (flips ? [...ring].reverse() : ring).map(toAxis);
  const sections = regions.map((r) => new wasm.CrossSection([r.outer, ...r.holes].map(ring2)));
  const all = wasm.CrossSection.union(sections);
  for (const s of sections) s.delete();
  const b = all.bounds();
  const far = Math.max(Math.abs(b.min[0]), Math.abs(b.max[0]), Math.abs(b.min[1]), Math.abs(b.max[1])) + 1;
  const half = wasm.CrossSection.square([far * 2, far * 4], false).translate([0, -far * 2]);
  const kept = all.intersect(half);
  half.delete();
  let warning = null;
  const before = all.area(), after = kept.area();
  all.delete();
  if (after < 1e-6) {
    kept.delete();
    throw new Error("The shape is on the axis line: pick an axis beside it.");
  }
  if (before - after > before * 1e-4 + 1e-6) warning = "Part of the shape crossed the axis, so only one side of it was turned.";
  const radius = kept.bounds().max[0];
  // Segments for a full turn; a part-way turn uses its share of them.
  const raw = kept.revolve(segmentsFor(radius), deg);
  kept.delete();
  // Face names: each surface after the sketch curve it was turned from, and
  // the two flat ends of a part-way revolve.
  const th = (deg * Math.PI) / 180;
  const endN = [-Math.sin(th), Math.cos(th)];
  const solid = labelled(wasm, raw, (nx, ny, nz, cx, cy, cz) => {
    if (deg < 360) {
      if (Math.abs(ny) > 0.999 && Math.abs(cy) < 1e-4) return label("start");
      const along = Math.abs(nx * endN[0] + ny * endN[1]);
      if (along > 0.999 && Math.abs(-cx * Math.sin(th) + cy * Math.cos(th)) < 1e-4) return label("end");
    }
    const r = Math.hypot(cx, cy);
    return label("side", sideOf(p0[0] + r * v[0] + cz * u[0], p0[1] + r * v[1] + cz * u[1]));
  });
  // Back into the sketch: radial out along v, the turning axis along u, and
  // the third way so the frame stays right-handed.
  const s = v[1] * u[0] - v[0] * u[1] > 0 ? 1 : -1;
  const m = [v[0], v[1], 0, 0, 0, 0, s, 0, u[0], u[1], 0, 0, p0[0], p0[1], 0, 1];
  const out = solid.transform(m);
  solid.delete();
  return { solid: out, warning };
}
