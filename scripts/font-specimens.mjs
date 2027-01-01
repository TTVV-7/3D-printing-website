// Writes src/design/text/specimens.json: each typeface's name set in that
// typeface, as SVG path data, for the editor's typeface picker. A list of
// forty-eight faces written in one face says nothing about any of them;
// written in themselves the list is the specimen. Paths rather than the
// fonts, so the picker costs a few kilobytes and not five megabytes.
//
//   node scripts/font-specimens.mjs
//
// Run it again after adding a face to src/design/text/faces.js.

import { readFile, writeFile } from "node:fs/promises";
import opentype from "opentype.js";
import { FACES } from "../src/design/text/faces.js";

// Capitals this many units tall, the baseline at y = 0 (SVG, y down).
const CAP = 40;

// Path data in whole units: opentype.js's own toPathData(0) runs numbers
// together ("L71 0" comes out "L710").
const num = (v) => {
  const s = String(Math.round(v));
  return s === "-0" ? "0" : s;
};
function pathData(commands) {
  let out = "";
  let at = "";
  for (const c of commands) {
    const values = c.type === "M" || c.type === "L" ? [c.x, c.y] : c.type === "Q" ? [c.x1, c.y1, c.x, c.y] : c.type === "C" ? [c.x1, c.y1, c.x2, c.y2, c.x, c.y] : [];
    // A line to where the pen already is draws nothing.
    const end = values.length ? `${num(values[values.length - 2])},${num(values[values.length - 1])}` : at;
    if (c.type === "L" && end === at) continue;
    at = end;
    out += c.type;
    values.forEach((v, i) => {
      const t = num(v);
      out += i > 0 && !t.startsWith("-") ? ` ${t}` : t;
    });
  }
  return out;
}

const out = {};
for (const [key, face] of Object.entries(FACES)) {
  const bytes = await readFile(new URL(`../public/fonts/faces/${face.file}`, import.meta.url));
  const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const H = font.charToGlyph("H").getBoundingBox().y2 || font.unitsPerEm * 0.7;
  const size = (CAP * font.unitsPerEm) / H;
  let glyphs;
  try {
    glyphs = font.stringToGlyphs(face.label);
  } catch {
    glyphs = Array.from(face.label).map((ch) => font.charToGlyph(ch));
  }
  let x = 0;
  const parts = [];
  let x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    const path = g.getPath(x, 0, size);
    const box = path.getBoundingBox();
    if (Number.isFinite(box.x1) && box.x2 > box.x1) {
      x0 = Math.min(x0, box.x1);
      x1 = Math.max(x1, box.x2);
    }
    parts.push(pathData(path.commands));
    let kern = 0;
    try {
      if (i + 1 < glyphs.length) kern = font.getKerningValue(g, glyphs[i + 1]) || 0;
    } catch {
      kern = 0;
    }
    x += ((g.advanceWidth ?? 0) + kern) * (size / font.unitsPerEm);
  }
  out[key] = { d: parts.join(""), x: Math.floor(x0), w: Math.ceil(x1 - Math.floor(x0)) };
}

const file = new URL("../src/design/text/specimens.json", import.meta.url);
await writeFile(file, `${JSON.stringify(out)}\n`);
const kb = Math.round(JSON.stringify(out).length / 1024);
console.log(`wrote ${Object.keys(out).length} specimens, ${kb} KB`);
