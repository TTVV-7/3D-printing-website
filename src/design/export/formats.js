// STL and 3MF files from the kernel's meshes (worker.js `export`), and the
// design file. Plain bytes, no three.js, so Node tests can check them.
//
// A mesh is { id, vertices: Float32Array [x, y, z, ...], triangles: Uint32Array
// [a, b, c, ...] }, closed and wound outward (Manifold's), in millimetres,
// the bed's middle at the origin.

import { strFromU8, strToU8, unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { BED, readDoc } from "../model/doc.js";

// --- STL ---------------------------------------------------------------------

// One binary STL of every body (slicers split it into parts on import).
export function toStl(meshes, name = "Print Yours design") {
  const total = meshes.reduce((n, m) => n + m.triangles.length / 3, 0);
  const buffer = new ArrayBuffer(84 + 50 * total);
  const bytes = new Uint8Array(buffer);
  const header = strToU8(`${name} - designed at printyours.ca`.slice(0, 79));
  bytes.set(header, 0);
  const view = new DataView(buffer);
  view.setUint32(80, total, true);
  let o = 84;
  for (const { vertices: p, triangles: t } of meshes) {
    for (let i = 0; i < t.length; i += 3) {
      const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (const v of [nx, ny, nz, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]) {
        view.setFloat32(o, v, true);
        o += 4;
      }
      view.setUint16(o, 0, true);
      o += 2;
    }
  }
  return bytes;
}

// --- 3MF ---------------------------------------------------------------------

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (v) => {
  const s = (Math.round(v * 1e4) / 1e4).toString();
  return s === "-0" ? "0" : s;
};

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="json" ContentType="application/json"/>
</Types>
`;

const RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>
`;

export const DESIGN_ENTRY = "Metadata/printyours-design.json";

// A 3MF with one object per body, each named with its filament colour and
// given it as a base material (so viewers show it), the parts placed in the
// middle of the bed (BED), and the design itself inside for opening it again.
//   parts: [{ mesh, name, colour: { key, name, hex } }]
export function to3mf(parts, doc, { title = doc?.name ?? "Print Yours design" } = {}) {
  const colours = [];
  for (const p of parts) if (!colours.some((c) => c.key === p.colour.key)) colours.push(p.colour);
  const out = [];
  out.push(`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-CA" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">${xml(title)}</metadata>
  <metadata name="Application">Print Yours designer (printyours.ca/design)</metadata>
  <metadata name="CreationDate">${new Date().toISOString().slice(0, 10)}</metadata>
  <resources>
    <basematerials id="1">
${colours.map((c) => `      <base name="${xml(c.name)}" displaycolor="${xml(c.hex.toUpperCase())}FF"/>`).join("\n")}
    </basematerials>
`);
  parts.forEach((part, i) => {
    const { vertices: p, triangles: t } = part.mesh;
    const lines = [`    <object id="${i + 2}" type="model" name="${xml(`${part.name} (${part.colour.name})`)}" pid="1" pindex="${colours.findIndex((c) => c.key === part.colour.key)}">`, "      <mesh>", "        <vertices>"];
    for (let v = 0; v < p.length; v += 3) lines.push(`          <vertex x="${num(p[v])}" y="${num(p[v + 1])}" z="${num(p[v + 2])}"/>`);
    lines.push("        </vertices>", "        <triangles>");
    for (let k = 0; k < t.length; k += 3) lines.push(`          <triangle v1="${t[k]}" v2="${t[k + 1]}" v3="${t[k + 2]}"/>`);
    lines.push("        </triangles>", "      </mesh>", "    </object>");
    out.push(lines.join("\n") + "\n");
  });
  out.push("  </resources>\n  <build>\n");
  const shift = `1 0 0 0 1 0 0 0 1 ${num(BED.x / 2)} ${num(BED.y / 2)} 0`;
  parts.forEach((_, i) => out.push(`    <item objectid="${i + 2}" transform="${shift}"/>\n`));
  out.push("  </build>\n</model>\n");
  const files = {
    "[Content_Types].xml": strToU8(CONTENT_TYPES),
    "_rels/.rels": strToU8(RELS),
    "3D/3dmodel.model": strToU8(out.join("")),
  };
  if (doc) files[DESIGN_ENTRY] = strToU8(JSON.stringify(doc));
  return zipSync(files, { level: 6 });
}

// --- the design file ---------------------------------------------------------

export const designBytes = (doc) => strToU8(JSON.stringify(doc, null, 1));

// A design from a file's bytes: a saved .json, or a 3MF made here. Throws
// with a plain reason otherwise.
export function readDesignBytes(bytes, fileName = "") {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".3mf") || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    let entries;
    try {
      entries = unzipSync(bytes, { filter: (f) => f.name === DESIGN_ENTRY });
    } catch {
      throw new Error("That 3MF couldn't be read.");
    }
    if (!entries[DESIGN_ENTRY]) throw new Error("That 3MF wasn't made in this editor, so there's no design in it to open. Send it with a quote request instead.");
    return readDoc(strFromU8(entries[DESIGN_ENTRY]));
  }
  let text;
  try {
    text = strFromU8(bytes);
    JSON.parse(text);
  } catch {
    throw new Error("Open a design saved from here (.json) or a 3MF made here.");
  }
  return readDoc(text);
}

// A file name from the design's name: "Shelf bracket" -> "shelf-bracket".
export function fileSlug(name) {
  const slug = String(name ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return slug || "print-yours-design";
}
