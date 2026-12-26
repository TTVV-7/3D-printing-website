// Writes a customer's model as a 3MF that says which filament each triangle
// prints in, the way OrcaSlicer, Snapmaker Orca and Bambu Studio paint them.
// The slicer prices it in colour (slicer/server.py), and it opens in Snapmaker
// Orca ready to print. The shape itself isn't touched.
import { Zip, ZipDeflate, strToU8 } from "three/examples/jsm/libs/fflate.module.js";
import { weld } from "./regions.js";

// Past this the file takes too long to write in a browser tab.
export const MAX_PAINT_TRIANGLES = 1_000_000;

// A whole triangle in filament 1-4, as paint_color writes it. The object is in
// filament 1 already, so those triangles say nothing.
const PAINT = ["", "", ' paint_color="8"', ' paint_color="0C"', ' paint_color="1C"'];
const CHUNK = 40_000;

const TYPES =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>';
const RELS =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';

const num = (v) => String(Math.round(v * 1e5) / 1e5);
const breathe = () => new Promise((r) => setTimeout(r));

// `ids` is findAreas' ids and `filament(id)` the filament (1-4) of an area, or
// leave both out for a model in one colour. `codes` is freehand.js's paint_color
// for every triangle instead. `scale` is 25.4 for a model in inches.
// Returns the file's bytes.
export async function paint3mf(geometries, { ids = null, filament = () => 1, codes = null, scale = 1 } = {}) {
  const out = [];
  let failed = null;
  const zip = new Zip((err, data) => (err ? (failed = err) : out.push(data)));
  const add = (name) => {
    const f = new ZipDeflate(name, { level: 4 });
    // The same painting is always the same bytes, so the slicer knows it again.
    f.mtime = new Date(2026, 0, 1);
    zip.add(f);
    return f;
  };
  const whole = (name, text) => add(name).push(strToU8(text), true);

  whole("[Content_Types].xml", TYPES);
  whole("_rels/.rels", RELS);
  const model = add("3D/3dmodel.model");
  const write = (text) => model.push(strToU8(text));
  write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-01.09.00.00</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><resources>',
  );
  const items = [], settings = [];
  for (const [g, geometry] of geometries.entries()) {
    const p = geometry.attributes.position.array;
    const { points, corner } = weld(p, 0.001 / scale);
    let low = Infinity;
    for (let i = 2; i < p.length; i += 3) low = Math.min(low, p[i]);
    const id = g + 1;
    write(`<object id="${id}" type="model"><mesh><vertices>`);
    for (let from = 0; from < points.length; from += CHUNK) {
      let text = "";
      for (let k = from; k < Math.min(points.length, from + CHUNK); k++) {
        const i = points[k] * 3;
        text += `<vertex x="${num(p[i] * scale)}" y="${num(p[i + 1] * scale)}" z="${num(p[i + 2] * scale)}"/>`;
      }
      write(text);
      await breathe();
    }
    write("</vertices><triangles>");
    for (let from = 0; from < corner.length / 3; from += CHUNK) {
      let text = "";
      for (let t = from; t < Math.min(corner.length / 3, from + CHUNK); t++) {
        const a = corner[t * 3], b = corner[t * 3 + 1], c = corner[t * 3 + 2];
        if (a === b || b === c || a === c) continue;
        text += `<triangle v1="${a}" v2="${b}" v3="${c}"${codes ? codes[g][t] && ` paint_color="${codes[g][t]}"` : ids ? PAINT[filament(ids[g][t])] : ""}/>`;
      }
      write(text);
      await breathe();
    }
    write("</triangles></mesh></object>");
    // On the bed, wherever the file had it.
    items.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 0 0 ${num(-low * scale)}" printable="1"/>`);
    settings.push(`<object id="${id}"><metadata key="extruder" value="1"/></object>`);
  }
  write(`</resources><build>${items.join("")}</build></model>`);
  model.push(new Uint8Array(0), true);
  whole("Metadata/model_settings.config", `<?xml version="1.0" encoding="UTF-8"?>\n<config>${settings.join("")}</config>`);
  zip.end();
  if (failed) throw failed;
  const bytes = new Uint8Array(out.reduce((n, d) => n + d.length, 0));
  let at = 0;
  for (const d of out) {
    bytes.set(d, at);
    at += d.length;
  }
  return bytes;
}
