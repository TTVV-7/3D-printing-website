import assert from "node:assert/strict";
import { test } from "node:test";
import { zipSync, strToU8 } from "three/examples/jsm/libs/fflate.module.js";
import { measureFile, parse3mf } from "./meshEstimate.js";
import { readModel } from "./read3mf.js";
import { sliceLimitMs } from "./firmPrice.js";

const read = (xml) => readModel(strToU8(xml));
const V = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]];
const T = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]];
const mesh = (extra = "", ns = "") =>
  `<${ns}mesh><${ns}vertices>${V.map(([x, y, z]) => `<${ns}vertex x="${x}" y="${y}" z="${z}"/>`).join("\n")}</${ns}vertices>` +
  `<${ns}triangles>${T.map(([a, b, c], i) => `<${ns}triangle v1="${a}" v2="${b}" v3="${c}" ${i ? "" : extra}/>`).join("")}</${ns}triangles></${ns}mesh>`;
const model = (body, build, unit = "millimeter") => `<?xml version="1.0"?>\n<model unit="${unit}">${`<resources>${body}</resources>`}<build>${build}</build></model>`;
const pack = (files) => zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v]))).buffer;
const one = (xml) => pack({ "3D/3dmodel.model": xml });
const measure = async (buffer) => (await measureFile({ name: "a.3mf", arrayBuffer: async () => buffer })).measure;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3 * Math.max(1, Math.abs(b)), `${a} is not ${b}`);

test("reads numbers however they're written", () => {
  const m = read(`<model><object id='1'><mesh><vertices><vertex z='-.5' y="+1.25e2" x = "0.1234567890123456789"/><vertex x="-12.000001" y="3" z="1E-3"/></vertices></mesh></object></model>`);
  assert.deepEqual([...m.objects[1].vertices.a.subarray(0, 6)], [0.12345678901234568, 125, -0.5, -12.000001, 3, 0.001]);
});

test("a tetrahedron, with prefixes, comments and other extensions' vertices", async () => {
  const xml = `<?xml version="1.0"?><!-- <item objectid="1"/> > --><m:model unit="millimeter"><m:resources><s:slicestack><s:vertices><s:vertex x="99" y="99"/></s:vertices></s:slicestack><m:object id="1">${mesh("", "m:")}</m:object></m:resources><m:build><m:item objectid="1"/></m:build></m:model>`;
  const m = await measure(one(xml));
  near(m.volume, 1000 / 6);
  assert.equal(m.triangles, 4);
});

test("units, moves and mirrors", async () => {
  near((await measure(one(model(`<object id="1">${mesh()}</object>`, `<item objectid="1" transform="2 0 0 0 2 0 0 0 2 5 5 5"/>`, "centimeter")))).volume, (1000 / 6) * 8000);
  // Two copies, one mirrored: volumes add up rather than cancel.
  const twice = await measure(one(model(`<object id="1">${mesh()}</object>`, `<item objectid="1"/><item objectid="1" transform="-1 0 0 0 1 0 0 0 1 0 0 0"/><item objectid="1" printable="0"/>`)));
  near(twice.volume, 2000 / 6);
});

test("Bambu and Orca projects keep parts in other files", async () => {
  const m = await measure(pack({
    "_rels/.rels": `<Relationships><Relationship Target="/3D/3dmodel.model"/></Relationships>`,
    "3D/3dmodel.model": model(`<object id="2"><components><component p:path="/3D/Objects/a&amp;b.model" objectid="1" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>`, `<item objectid="2"/>`),
    "3D/Objects/a&b.model": model(`<object id="1">${mesh()}</object>`, ""),
  }));
  near(m.volume, 1000 / 6);
});

test("notices a painted model", () => {
  const seen = (extra) => { const s = {}; parse3mf(one(model(`<object id="1">${mesh(extra)}</object>`, `<item objectid="1"/>`)), s); return Boolean(s.coloured); };
  assert.equal(seen(`paint_color="4"`), true);
  assert.equal(seen(`slic3rpe:mmu_segmentation="4"`), true);
  assert.equal(seen(`paint_color=""`), false);
  assert.equal(seen(`pid="1" p1="0"`), false);
});

test("bad files fail instead of hanging", async () => {
  await assert.rejects(measure(one("<model><resources><object id='1'><mesh><vertices><vertex x='1")));
  await assert.rejects(measure(one("not a model")));
  await assert.rejects(measure(one(model("", `<item objectid="7"/>`))));
  // A triangle that names a missing corner is left out.
  const m = await measure(one(model(`<object id="1">${mesh().replace("</triangles>", `<triangle v1="0" v2="1" v3="9"/><triangle v1="0"/></triangles>`)}</object>`, `<item objectid="1"/>`)));
  assert.equal(m.triangles, 4);
});

test("UTF-16 files", async () => {
  const xml = "\ufeff" + model(`<object id="1">${mesh()}</object>`, `<item objectid="1"/>`);
  near((await measure(pack({ "3D/3dmodel.model": new Uint8Array(Buffer.from(xml, "utf16le")) }))).volume, 1000 / 6);
});

test("the slicer gets a limited time", () => {
  assert.equal(sliceLimitMs(1), 45_000);
  assert.equal(sliceLimitMs(5), 85_000);
});

test("sees the colours of a design from the /design editor (base materials)", async () => {
  const { to3mf } = await import("../design/export/formats.js");
  const { colourFee } = await import("./colourPrice.js");
  const tet = { vertices: V.flat(), triangles: T.flat() };
  const part = (name, key, hex) => ({ mesh: tet, name, colour: { key, name: key, hex } });
  const file = (parts) => ({ name: "untitled-part.3mf", arrayBuffer: async () => to3mf(parts, null).slice().buffer });

  const two = await measureFile(file([part("Box 1", "grey", "#9ca3af"), part("Box 2", "red", "#dc2626")]));
  assert.equal(two.coloured, true);
  assert.deepEqual(two.colours, ["#9ca3af", "#dc2626"]);
  assert.deepEqual(two.geometries.map((g) => g.userData.hex), ["#9ca3af", "#dc2626"]);
  assert.equal(colourFee(two.colours, "PLA"), 2);

  // Black and white parts are free, as when picked in the form.
  const bw = await measureFile(file([part("A", "black", "#1a1a1a"), part("B", "white", "#f5f5f4"), part("C", "red", "#dc2626")]));
  assert.equal(colourFee(bw.colours, "PLA"), 1);

  // One colour, or parts with no base material, is not a coloured file.
  const single = await measureFile(file([part("A", "red", "#dc2626"), part("B", "red", "#dc2626")]));
  assert.equal(single.coloured, false);
  assert.equal(single.colours, null);
  const plain = parse3mf(one(model(`<object id="1">${mesh()}</object><object id="2">${mesh()}</object>`, `<item objectid="1"/><item objectid="2"/>`)), {});
  assert.deepEqual(plain.map((g) => g.userData.hex), [undefined, undefined]);
});
