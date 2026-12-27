// Reads the XML inside a 3MF (a *.model file) straight from its bytes. A
// detailed model is over 100 MB of text; building a DOM from that froze the
// page for many seconds. Only what a price and a preview need is kept.

const LT = 60, GT = 62, SLASH = 47, EQ = 61, QUOTE = 34, APOS = 39, COLON = 58;
const space = (c) => c === 32 || c === 10 || c === 13 || c === 9;
const ascii = new TextDecoder();
const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENTITY[e]);
const same = (b, from, to, word) => {
  if (to - from !== word.length) return false;
  for (let i = 0; i < word.length; i++) if (b[from + i] !== word.charCodeAt(i)) return false;
  return true;
};

const TEN = Array.from({ length: 23 }, (_, i) => 10 ** i); // exact as doubles

// A number written in b[from..to). Plain decimals are read digit by digit;
// anything longer or unusual goes through Number.
function number(b, from, to) {
  let i = from, neg = false, n = 0, digits = 0, frac = 0, dot = false;
  if (b[i] === 45) { neg = true; i++; } else if (b[i] === 43) i++;
  for (; i < to; i++) {
    const c = b[i];
    if (c >= 48 && c <= 57) {
      n = n * 10 + (c - 48);
      if (n) digits++;
      if (dot) frac++;
    } else if (c === 46 && !dot) dot = true;
    else break;
  }
  if (i < to || digits > 15 || frac > 22 || to === from) return parseFloat(ascii.decode(b.subarray(from, to)));
  n /= TEN[frac];
  return neg ? -n : n;
}

// A typed array that grows as it's filled.
class Numbers {
  constructor(Type) { this.a = new Type(3 * 1024); this.n = 0; }
  push3(x, y, z) {
    if (this.n + 3 > this.a.length) {
      const bigger = new this.a.constructor(this.a.length * 2);
      bigger.set(this.a);
      this.a = bigger;
    }
    this.a[this.n++] = x; this.a[this.n++] = y; this.a[this.n++] = z;
  }
}

const NONE = 0xffffffff;

// Returns { unit, objects: { id: { vertices, triangles, components, hex } },
// items, coloured }. hex is the object's colour from a core-spec base material
// (pid/pindex), as "#rrggbb", or null. vertices and triangles are Numbers (or null without a mesh);
// components and items are plain attributes by local name, in file order.
export function readModel(bytes) {
  let b = bytes;
  // UTF-16 is allowed but rare: turn it into the usual kind first.
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) {
    b = new TextEncoder().encode(new TextDecoder(b[0] === 0xff ? "utf-16le" : "utf-16be").decode(b));
  }
  const out = { unit: "millimeter", objects: Object.create(null), items: [], coloured: false, found: false };
  let object = null, inMesh = false;
  // Base material colours by group id, for objects that name one with pid.
  const groups = Object.create(null);
  let group = null;
  const end = b.length;
  // One tag's attributes, as positions: name from, name to, value from, value to.
  const at = [];

  for (let i = b.indexOf(LT); i !== -1; i = b.indexOf(LT, i)) {
    i++;
    if (b[i] === 33) { // <!-- comment --> or <![CDATA[ ]]>
      const [close, skip] = b[i + 1] === 45 ? ["-->", 3] : b[i + 1] === 91 ? ["]]>", 3] : [">", 1];
      while (i < end && !same(b, i, i + skip, close)) i++;
      continue;
    }
    const closing = b[i] === SLASH;
    if (closing) i++;
    let name = i;
    while (i < end && !space(b[i]) && b[i] !== GT && b[i] !== SLASH) { if (b[i] === COLON) name = i + 1; i++; }
    const nameEnd = i;
    const is = (word) => same(b, name, nameEnd, word);

    if (closing) {
      if (is("mesh")) inMesh = false;
      else if (is("object")) object = null;
      else if (is("basematerials")) group = null;
      continue;
    }

    at.length = 0;
    let empty = false;
    while (i < end && b[i] !== GT) {
      if (space(b[i])) { i++; continue; }
      if (b[i] === SLASH || b[i] === 63) { empty = true; i++; continue; }
      const from = i;
      while (i < end && b[i] !== EQ && b[i] !== GT && !space(b[i])) i++;
      const to = i;
      while (i < end && space(b[i])) i++;
      if (b[i] !== EQ) continue;
      i++;
      while (i < end && space(b[i])) i++;
      const q = b[i];
      if (q !== QUOTE && q !== APOS) throw new Error("Not a 3MF this can read");
      const v = ++i;
      while (i < end && b[i] !== q) i++;
      at.push(from, to, v, i);
      i++;
    }
    if (i >= end) throw new Error("The 3MF is cut short");

    if (inMesh) {
      if (is("vertex")) {
        let x = NaN, y = NaN, z = NaN;
        for (let k = 0; k < at.length; k += 4) {
          if (at[k + 1] - at[k] !== 1) continue;
          const c = b[at[k]];
          if (c === 120) x = number(b, at[k + 2], at[k + 3]);
          else if (c === 121) y = number(b, at[k + 2], at[k + 3]);
          else if (c === 122) z = number(b, at[k + 2], at[k + 3]);
        }
        object.vertices.push3(x, y, z);
      } else if (is("triangle")) {
        let v1 = NONE, v2 = NONE, v3 = NONE;
        for (let k = 0; k < at.length; k += 4) {
          const len = at[k + 1] - at[k];
          if (len === 2 && b[at[k]] === 118) {
            const n = number(b, at[k + 2], at[k + 3]);
            const w = b[at[k] + 1];
            if (w === 49) v1 = n;
            else if (w === 50) v2 = n;
            else if (w === 51) v3 = n;
          } else if (!out.coloured && len > 3 && at[k + 3] > at[k + 2] && (same(b, at[k], at[k + 1], "paint_color") || same(b, at[k], at[k + 1], "slic3rpe:mmu_segmentation"))) {
            out.coloured = true;
          }
        }
        object.triangles.push3(v1, v2, v3);
      }
      continue;
    }

    const attrs = () => {
      const o = {};
      for (let k = 0; k < at.length; k += 4) {
        const key = ascii.decode(b.subarray(at[k], at[k + 1])).replace(/^.*:/, "");
        o[key] ??= unescape(ascii.decode(b.subarray(at[k + 2], at[k + 3])));
      }
      return o;
    };
    if (is("model")) {
      out.found = true;
      out.unit = attrs().unit || out.unit;
    } else if (is("basematerials")) {
      group = groups[attrs().id] = [];
      if (empty) group = null;
    } else if (is("base") && group) {
      const hex = /^#[0-9a-f]{6}/i.exec(attrs().displaycolor ?? "");
      group.push(hex ? hex[0].toLowerCase() : null);
    } else if (is("object")) {
      const a = attrs();
      object = { vertices: null, triangles: null, components: [], hex: groups[a.pid]?.[Number(a.pindex) || 0] ?? null };
      out.objects[a.id] ??= object;
      if (empty) object = null;
    } else if (is("mesh") && object && !empty) {
      object.vertices = new Numbers(Float64Array);
      object.triangles = new Numbers(Uint32Array);
      inMesh = true;
    } else if (is("component") && object) object.components.push(attrs());
    else if (is("item")) out.items.push(attrs());
  }
  return out;
}
