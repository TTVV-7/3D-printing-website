// Patterns and mirrors: copies of a part joined into it.
//   linear:   count copies in a row along X, Y or Z, `spacing` apart
//             (negative goes the other way)
//   circular: count copies spread round an axis (X, Y or Z) through
//             `centre`, over `angle` degrees (360: evenly all the way round)
//   mirror:   the part reflected across a plane square to X, Y or Z at
//             `at` (mm along that axis), kept with the original
// The copies are unioned with the part, so a pattern of holes made by a cut
// is done by patterning the cutting part before the cut, or patterning the
// finished part.

const AXES = { x: 0, y: 1, z: 2 };

// Column-major 4x4: rotation by `deg` about axis k through point c.
function turn(k, deg, c) {
  const a = (deg * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
  // Rows of the 3x3.
  const R = k === 0 ? [[1, 0, 0], [0, cs, -sn], [0, sn, cs]] : k === 1 ? [[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]] : [[cs, -sn, 0], [sn, cs, 0], [0, 0, 1]];
  const t = [0, 1, 2].map((i) => c[i] - (R[i][0] * c[0] + R[i][1] * c[1] + R[i][2] * c[2]));
  return [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, t[0], t[1], t[2], 1];
}

// The copies a pattern adds, each as a function of the part (a Manifold)
// giving a new Manifold.
export function patternCopies(f) {
  const k = AXES[f.axis] ?? 0;
  if (f.kind === "mirror") {
    const n = [0, 0, 0];
    n[k] = 1;
    const shift = [0, 0, 0];
    shift[k] = 2 * (Number(f.at) || 0);
    return [(m) => {
      const flipped = m.mirror(n);
      const out = flipped.translate(shift);
      flipped.delete();
      return out;
    }];
  }
  const count = Math.max(1, Math.min(100, Math.round(Number(f.count) || 1)));
  const out = [];
  if (f.kind === "circular") {
    const angle = Math.max(-360, Math.min(360, Number(f.angle) || 360));
    const step = Math.abs(angle) >= 360 ? angle / count : count > 1 ? angle / (count - 1) : 0;
    const c = f.centre ?? [0, 0, 0];
    for (let i = 1; i < count; i++) {
      const mat = turn(k, step * i, c);
      out.push((m) => m.transform(mat));
    }
    return out;
  }
  const spacing = Number(f.spacing) || 0;
  for (let i = 1; i < count; i++) {
    const d = [0, 0, 0];
    d[k] = spacing * i;
    out.push((m) => m.translate(d));
  }
  return out;
}

// One line for the history and the quote: "6 round Z", "4 along X, 12 mm apart".
export function describePattern(f) {
  const axis = String(f.axis ?? "x").toUpperCase();
  if (f.kind === "mirror") return `Mirrored across ${axis} = ${Number(f.at) || 0} mm`;
  if (f.kind === "circular") return `${f.count} round ${axis}${Math.abs(Number(f.angle) || 360) < 360 ? ` over ${f.angle}°` : ""}`;
  return `${f.count} along ${axis}, ${f.spacing} mm apart`;
}
