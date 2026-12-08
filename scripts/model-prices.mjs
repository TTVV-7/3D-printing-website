// Prices the models shown on the 3D models page with the quote form's own
// formula (src/lib/estimateMath.js + `estimate` in site.config.js), so the
// price on a card matches what the instant estimate says for the same file.
//
//   node scripts/model-prices.mjs /path/to/weave-trial
//
// Reads each shown model's print file (`printFile`, else `file`) from a local
// checkout of the models repo, measures it, and prints the grams, hours and
// price for one copy. Paste the prices into catalog.js as `price` (and set
// `material` there first if a model isn't PLA).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { unzipSync, strFromU8 } from "three/examples/jsm/libs/fflate.module.js";

import { models } from "../src/models/catalog.js";
import { estimate } from "../site.config.js";
import { partUsage } from "../src/lib/estimateMath.js";

const repo = process.argv[2];
if (!repo) {
  console.error("Usage: node scripts/model-prices.mjs /path/to/weave-trial");
  process.exit(1);
}

const UNIT_MM = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

// 3MF transform "m00 m01 m02 m10 m11 m12 m20 m21 m22 m30 m31 m32", row vectors.
const parseTransform = (s) => {
  const v = (s || "").trim().split(/\s+/).map(Number);
  return v.length === 12 && !v.some(Number.isNaN) ? v : IDENTITY;
};
// a then b (row-vector convention: p * a * b).
const compose = (a, b) => {
  const r = [];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j] + (i === 3 ? b[9 + j] : 0);
  return r;
};
const apply = (m, [x, y, z]) => [
  x * m[0] + y * m[3] + z * m[6] + m[9],
  x * m[1] + y * m[4] + z * m[7] + m[10],
  x * m[2] + y * m[5] + z * m[8] + m[11],
];
const det = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map((a) => [a[1].replace(/^\w+:/, ""), a[2]]));

// Triangles of a 3MF in mm, transforms applied (plain and Bambu/Orca projects).
function triangles3mf(buffer) {
  const zip = unzipSync(new Uint8Array(buffer), { filter: (f) => /\.model$|_rels\/\.rels$/i.test(f.name) });
  const files = {};
  let rels = "";
  for (const [name, bytes] of Object.entries(zip)) {
    if (/_rels\/\.rels$/i.test(name)) rels = strFromU8(bytes);
    else files["/" + name.replace(/^\//, "")] = strFromU8(bytes);
  }
  const target = rels.match(/Target="([^"]+\.model)"/i)?.[1];
  const rootPath = target ? "/" + target.replace(/^\//, "") : "/3D/3dmodel.model";
  const parsed = {};
  const model = (path) => {
    if (parsed[path]) return parsed[path];
    const xml = files[path];
    if (!xml) return null;
    const unit = UNIT_MM[xml.match(/<(?:\w+:)?model[^>]*\sunit="(\w+)"/)?.[1] || "millimeter"] ?? 1;
    const objects = {};
    for (const o of xml.matchAll(/<(?:\w+:)?object\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?object>/g)) objects[attrs(o[1]).id] = o[2];
    return (parsed[path] = { unit, objects, xml });
  };

  const out = [];
  function emit(path, id, matrix, depth) {
    const m = model(path);
    const body = depth < 16 && m?.objects[id];
    if (!body) return;
    const verts = [...body.matchAll(/<(?:\w+:)?vertex\b([^>]*)\/?>/g)].map((v) => {
      const a = attrs(v[1]);
      return apply(matrix, [a.x * m.unit, a.y * m.unit, a.z * m.unit]);
    });
    const flip = det(matrix) < 0;
    for (const t of body.matchAll(/<(?:\w+:)?triangle\b([^>]*)\/?>/g)) {
      const a = attrs(t[1]);
      const tri = (flip ? [a.v1, a.v3, a.v2] : [a.v1, a.v2, a.v3]).map((i) => verts[Number(i)]);
      if (tri.every(Boolean)) out.push(tri);
    }
    for (const c of body.matchAll(/<(?:\w+:)?component\b([^>]*)\/?>/g)) {
      const a = attrs(c[1]);
      emit(a.path || path, a.objectid, compose(parseTransform(a.transform), matrix), depth + 1);
    }
  }
  const root = model(rootPath);
  if (!root) throw new Error("no root model");
  for (const it of root.xml.matchAll(/<(?:\w+:)?item\b([^>]*)\/?>/g)) {
    const a = attrs(it[1]);
    if (a.printable === "0") continue;
    emit(a.path || rootPath, a.objectid, parseTransform(a.transform), 0);
  }
  return out;
}

function trianglesStl(buffer) {
  const dv = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const n = dv.getUint32(80, true);
  if (84 + n * 50 !== buffer.byteLength) throw new Error("ASCII STL not supported");
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    out.push([0, 1, 2].map((k) => [0, 1, 2].map((j) => dv.getFloat32(o + k * 12 + j * 4, true))));
  }
  return out;
}

function measure(tris) {
  let volume = 0, area = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const [a, b, c] of tris) {
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) (min[k] = Math.min(min[k], p[k])), (max[k] = Math.max(max[k], p[k]));
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return { volume: Math.abs(volume), area, size: max.map((x, k) => x - min[k]) };
}

// One copy on its own, setup included, never under the order minimum. The
// middle of the range the instant estimate shows, rounded to the dollar.
export function catalogPrice(m, material) {
  const u = partUsage(m, { material, quality: "" }, estimate);
  const total = u.grams * u.perGram + u.hours * estimate.machinePerHour + estimate.setupPerPart;
  return { grams: u.grams, hours: u.hours, price: Math.max(estimate.orderMinimum, Math.round(total)) };
}

const rows = [];
for (const m of models.filter((x) => x.show)) {
  const path = m.printFile || m.file;
  // A "/" path is served by this site from public/; only STL and 3MF can be measured.
  if (!/\.(3mf|stl)$/i.test(path)) {
    rows.push({ id: m.id, note: "no STL or 3MF to measure" });
    continue;
  }
  const full = path.startsWith("/") ? join(import.meta.dirname, "..", "public", path) : join(repo, path);
  // Some print files are on a branch of the models repo: check that branch out to price them.
  if (!existsSync(full)) {
    rows.push({ id: m.id, note: `not in this checkout: ${path}` });
    continue;
  }
  const buf = readFileSync(full);
  const tris = path.toLowerCase().endsWith(".3mf") ? triangles3mf(buf) : trianglesStl(buf);
  const mm = measure(tris);
  const material = m.material || estimate.defaultMaterial;
  const p = catalogPrice(mm, material);
  rows.push({
    id: m.id,
    material,
    size: mm.size.map((x) => Math.round(x)).join("x"),
    grams: Math.round(p.grams),
    hours: p.hours.toFixed(1),
    price: p.price,
  });
}
console.table(rows);
