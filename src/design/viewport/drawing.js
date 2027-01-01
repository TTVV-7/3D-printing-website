// Drawing a curve in a sketch, click by click: what the next click makes,
// what the rubber band shows meanwhile, and the sizes typed in on the way.
// Plain numbers in the sketch's [u, v] mm; the viewport feeds it snapped
// points.
//
// A draft is { kind, points: [[u, v], ...] (clicked so far), start (a line
// chain's first point), cursor: [u, v] | null, typed: { a, b } (strings) }.

import { radiusForFlats } from "../kernel/sketch.js";

const DEG = Math.PI / 180;

// The fields a kind takes once it has its first point.
export function typedFields(kind) {
  switch (kind) {
    case "line":
      return [{ key: "a", label: "Length", unit: "mm" }, { key: "b", label: "Angle", unit: "°" }];
    case "rect":
      return [{ key: "a", label: "Width", unit: "mm" }, { key: "b", label: "Height", unit: "mm" }];
    case "circle":
      return [{ key: "a", label: "Diameter", unit: "mm" }];
    case "polygon":
      return [{ key: "a", label: "Across flats", unit: "mm" }];
    default:
      return [];
  }
}

const value = (s) => {
  if (s === undefined || s === null || String(s).trim() === "") return null;
  const v = Number(String(s).replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

export const newDraft = (kind) => ({ kind, points: [], start: null, cursor: null, typed: {} });

// The point the next click would put down: the cursor, held to what's typed.
export function constrained(draft, cursor = draft.cursor) {
  const p0 = draft.points[draft.points.length - 1];
  if (!p0 || !cursor) return cursor;
  const a = value(draft.typed?.a), b = value(draft.typed?.b);
  const dx = cursor[0] - p0[0], dy = cursor[1] - p0[1];
  switch (draft.kind) {
    case "line": {
      if (a === null && b === null) return cursor;
      const angle = b !== null ? b * DEG : Math.atan2(dy, dx);
      const length = a !== null ? Math.abs(a) : Math.hypot(dx, dy);
      return [p0[0] + length * Math.cos(angle), p0[1] + length * Math.sin(angle)];
    }
    case "rect": {
      const w = a !== null ? Math.abs(a) * (Math.sign(dx) || 1) : dx;
      const h = b !== null ? Math.abs(b) * (Math.sign(dy) || 1) : dy;
      return [p0[0] + w, p0[1] + h];
    }
    case "circle": {
      if (a === null) return cursor;
      const angle = Math.hypot(dx, dy) > 1e-9 ? Math.atan2(dy, dx) : 0;
      return [p0[0] + (Math.abs(a) / 2) * Math.cos(angle), p0[1] + (Math.abs(a) / 2) * Math.sin(angle)];
    }
    case "polygon": {
      if (a === null) return cursor;
      const angle = Math.hypot(dx, dy) > 1e-9 ? Math.atan2(dy, dx) : 0;
      const r = radiusForFlats(Math.abs(a), draft.sides ?? 6);
      return [p0[0] + r * Math.cos(angle), p0[1] + r * Math.sin(angle)];
    }
    default:
      return cursor;
  }
}

// The entity the draft would make with the next click at `point` (the
// constrained cursor by default), or null if it'd be nothing.
export function draftEntity(draft, point = constrained(draft), { sides = 6 } = {}) {
  const pts = draft.points;
  if (!pts.length || !point) return null;
  const p0 = pts[0];
  const far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-6;
  switch (draft.kind) {
    case "line":
      return far(pts[pts.length - 1], point) ? { kind: "line", a: pts[pts.length - 1], b: point } : null;
    case "rect":
      return Math.abs(point[0] - p0[0]) > 1e-6 && Math.abs(point[1] - p0[1]) > 1e-6 ? { kind: "rect", a: p0, b: point } : null;
    case "circle":
      return far(p0, point) ? { kind: "circle", c: p0, r: Math.hypot(point[0] - p0[0], point[1] - p0[1]) } : null;
    case "polygon": {
      if (!far(p0, point)) return null;
      const r = Math.hypot(point[0] - p0[0], point[1] - p0[1]);
      return { kind: "polygon", c: p0, r, sides, rot: Math.atan2(point[1] - p0[1], point[0] - p0[0]) / DEG };
    }
    case "arc":
      if (pts.length === 1) return far(p0, point) ? { kind: "line", a: p0, b: point } : null;
      return far(p0, point) && far(pts[1], point) ? { kind: "arc", a: p0, b: pts[1], m: point } : null;
    default:
      return null;
  }
}

// A click at `point` (snapped): { draft, entity } with entity what to add
// (or null) and draft what's left (null when the curve is done).
export function clickDraft(draft, point, opts = {}) {
  const at = draft.points.length ? constrained(draft, point) : point;
  if (!draft.points.length) {
    return { draft: { ...draft, points: [at], start: draft.kind === "line" ? at : null, cursor: at, typed: {} }, entity: null };
  }
  if (draft.kind === "arc" && draft.points.length === 1) {
    if (Math.hypot(at[0] - draft.points[0][0], at[1] - draft.points[0][1]) < 1e-6) return { draft, entity: null };
    return { draft: { ...draft, points: [draft.points[0], at], typed: {} }, entity: null };
  }
  const entity = draftEntity(draft, at, opts);
  if (!entity) return { draft, entity: null };
  if (draft.kind === "line") {
    // Back on the chain's first point closes it.
    const closed = draft.start && draft.points.length && Math.hypot(at[0] - draft.start[0], at[1] - draft.start[1]) < 1e-6;
    return { draft: closed ? null : { ...draft, points: [at], cursor: at, typed: {} }, entity };
  }
  return { draft: null, entity };
}

// What the rubber band measures, for the label beside it.
export function draftLabel(draft, opts = {}) {
  const e = draftEntity(draft, constrained(draft), opts);
  if (!e) return null;
  const f = (v) => `${Math.round(v * 10) / 10}`;
  switch (e.kind) {
    case "line": {
      const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      const ang = ((Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) / DEG) + 360) % 360;
      return `${f(l)} mm · ${f(ang)}°`;
    }
    case "rect":
      return `${f(Math.abs(e.b[0] - e.a[0]))} × ${f(Math.abs(e.b[1] - e.a[1]))} mm`;
    case "circle":
      return `⌀ ${f(e.r * 2)} mm`;
    case "polygon":
      return `${f(2 * e.r * Math.cos(Math.PI / e.sides))} mm across`;
    case "arc":
      return null;
    default:
      return null;
  }
}
