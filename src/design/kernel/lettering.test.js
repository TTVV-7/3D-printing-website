import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import Module from "manifold-3d";
import { FACES, faceOf } from "../text/faces.js";
import { addFeature, emptyDoc, madeBodies, removeFeature, deleteBody } from "../model/doc.js";
import { createEvaluator } from "./evaluate.js";
import { createFonts } from "./fonts.js";
import { TAG_SHAPES, keyringCap, tagOutline } from "./lettering.js";
import { PRESETS, fontsNeeded, presetParams } from "./presets.js";
import { capUnits, contourDistance, setByInk, setText, textSection } from "./text.js";

const wasm = await Module();
wasm.setup();

const fonts = createFonts(async (key) => {
  const buf = await readFile(new URL(`../../../public/fonts/faces/${faceOf(key).file}`, import.meta.url));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
});
await fonts.load(Object.keys(FACES));

function context() {
  const keys = new Map();
  return { wasm, clearance: 0.2, id: (k) => (keys.has(k) ? keys.get(k) : (keys.set(k, keys.size + 1), keys.size)), font: (k) => fonts.get(k) };
}

const ok = (m) => {
  assert.equal(m.status(), "NoError");
  assert.ok(!m.isEmpty(), "not empty");
};

test("every one of the 48 faces loads and sets a name", () => {
  assert.equal(Object.keys(FACES).length, 48);
  for (const key of Object.keys(FACES)) {
    const font = fonts.get(key);
    assert.ok(font, `${key} parsed (${fonts.failed(key) ?? ""})`);
    const glyphs = setText(font, "Abe", { size: 10 });
    assert.ok(glyphs.length >= 3, key);
  }
});

test("a letter height is the height of a capital H", () => {
  for (const key of ["sans", "script", "condensed", "fraktur"]) {
    const font = fonts.get(key);
    const [g] = setText(font, "H", { size: 12 });
    const ys = g.contours.flat().map((p) => p[1]);
    assert.ok(Math.abs(Math.max(...ys) - 12) < 0.05, `${key}: ${Math.max(...ys)}`);
    assert.ok(capUnits(font) > 0);
  }
});

test("text is centred, can be shrunk to a width and turned", () => {
  const font = fonts.get("sans");
  const caps = textSection(wasm, font, "HEH", { size: 10 });
  assert.ok(Math.abs(caps.bounds().max[1] - caps.bounds().min[1] - 10) < 1e-3, "10 mm capitals");
  caps.delete();
  const cs = textSection(wasm, font, "Hello", { size: 10 });
  const { min, max } = cs.bounds();
  assert.ok(Math.abs(min[0] + max[0]) < 1e-6 && Math.abs(min[1] + max[1]) < 1e-6, "centred");
  const wide = max[0] - min[0];
  cs.delete();
  const fit = textSection(wasm, font, "Hello", { size: 10, width: wide / 2 });
  const b = fit.bounds();
  assert.ok(Math.abs(b.max[0] - b.min[0] - wide / 2) < 0.05, "shrunk to the width");
  fit.delete();
  const turned = textSection(wasm, font, "Hello", { size: 10, angle: 90 });
  const t = turned.bounds();
  assert.ok(Math.abs(t.max[1] - t.min[1] - wide) < 0.05, "turned on its side");
  turned.delete();
  // Lines stack downwards and widen nothing.
  const two = textSection(wasm, font, "Hi\nthere", { size: 10 });
  assert.ok(two.bounds().max[1] - two.bounds().min[1] > 25);
  two.delete();
});

test("an O keeps its counter: holes come through as holes", () => {
  const font = fonts.get("sans");
  const cs = textSection(wasm, font, "O", { size: 20 });
  const contours = cs.toPolygons();
  assert.equal(contours.length, 2);
  const outer = Math.abs(cs.area());
  cs.delete();
  const plain = wasm.CrossSection.nonZero([contours.find((c) => c.length && signed(c) > 0)]);
  assert.ok(plain.area() > outer * 1.3, "the counter is taken out of the area");
  plain.delete();
});

function signed(c) {
  let a = 0;
  for (let i = 0; i < c.length; i++) a += c[i][0] * c[(i + 1) % c.length][1] - c[(i + 1) % c.length][0] * c[i][1];
  return a / 2;
}

test("a keyring's letters are set by ink, each one touching the last", () => {
  for (const key of ["sans", "slab", "condensed"]) {
    const face = FACES[key];
    const glyphs = setByInk(fonts.get(key), "Freddie", { size: 14, gap: face.gap });
    assert.equal(glyphs.length, 7);
    for (let i = 1; i < glyphs.length; i++) {
      const d = contourDistance(glyphs[i - 1].contours, glyphs[i].contours);
      assert.ok(d <= Math.max(face.gap, 0) + 0.05, `${key} letter ${i}: ${d}`);
    }
  }
});

test("the text preset raises, engraves, inlays and stands alone", () => {
  for (const style of ["raised", "colour", "engraved", "inlay"]) {
    const out = PRESETS.text.build(context(), presetParams("text", { style, text: "Hi" }));
    const solid = out.solid ?? out;
    ok(solid);
    const { min, max } = solid.boundingBox();
    if (style === "raised" || style === "colour") assert.ok(max[2] > 0.9 && min[2] > -0.1, style);
    else assert.ok(min[2] < -0.9 && max[2] < 0.1, style);
    if (style === "inlay") {
      ok(out.parts.inlay);
      out.parts.inlay.delete();
    }
    solid.delete();
  }
  assert.throws(() => PRESETS.text.build(context(), presetParams("text", { text: "  " })), /Type/);
});

test("a name keyring is one piece with a ring hole, its letters a second body", () => {
  for (const key of ["sans", "script", "slab", "fraktur", "condensed", "drip"]) {
    const out = PRESETS.keyring.build(context(), presetParams("keyring", { font: key, text: "Freddie" }));
    ok(out.solid);
    ok(out.parts.letters);
    const body = out.solid;
    assert.equal(body.decompose().length, 1, `${key}: the body is one piece`);
    // A hole through it: genus 1 at least (the ring), more with counters.
    assert.ok(body.genus() >= 1, `${key}: genus ${body.genus()}`);
    const { min, max } = body.boundingBox();
    assert.ok(Math.abs(max[2] - 3) < 1e-6 && Math.abs(min[2]) < 1e-6, "3 mm body");
    assert.ok(Math.abs(out.parts.letters.boundingBox().max[2] - 4.2) < 1e-6, "letters 1.2 mm up");
    assert.ok(Math.abs(min[0] + max[0]) < 1e-6, "centred");
    body.delete();
    out.parts.letters.delete();
  }
  // One colour: one solid. Flat: no letters at all.
  const same = PRESETS.keyring.build(context(), presetParams("keyring", { letters: "same" }));
  ok(same);
  assert.equal(PRESETS.keyring.parts(presetParams("keyring", { letters: "same" })).length, 0);
  same.delete();
  assert.equal(keyringCap("sans"), 14);
  assert.equal(keyringCap("script"), 20);
});

test("every tag shape builds, one piece, with its ring hole", () => {
  for (const [shape] of TAG_SHAPES) {
    const outline = tagOutline(wasm, shape, 40, { height: 20 });
    assert.equal(outline.decompose().length, 1, shape);
    outline.delete();
    const solid = PRESETS.tag.build(context(), presetParams("tag", { shape }));
    ok(solid);
    assert.equal(solid.genus(), 1, `${shape}: one hole`);
    solid.delete();
  }
});

test("a design's fonts are the ones its lettering uses", () => {
  let doc = emptyDoc();
  [doc] = addFeature(doc, { type: "preset", preset: "keyring", params: { font: "script" }, at: { o: [0, 0, 0], n: [0, 0, 1] } });
  [doc] = addFeature(doc, { type: "preset", preset: "text", params: { font: "fraktur", style: "colour" }, at: { o: [0, 40, 0], n: [0, 0, 1] } });
  [doc] = addFeature(doc, { type: "preset", preset: "dowel", params: { style: "pin" }, at: { o: [0, 0, 0], n: [0, 0, 1] } });
  assert.deepEqual(fontsNeeded(doc).sort(), ["fraktur", "script"]);
});

test("inlaid text cuts its pocket and fills it, flush, as a body of its own", () => {
  let doc = emptyDoc();
  let box;
  [doc, box] = addFeature(doc, { type: "box", size: [60, 30, 4], at: { o: [0, 0, 0], n: [0, 0, 1] }, mode: "new" });
  let text;
  [doc, text] = addFeature(doc, { type: "preset", preset: "text", params: { text: "INLAY", style: "inlay", size: 8, depth: 0.6 }, at: { o: [0, 0, 4], n: [0, 0, 1], x: [1, 0, 0] }, target: box.body });
  assert.ok(text.parts?.inlay, "a body for the inlay");
  assert.notEqual(doc.bodies[text.parts.inlay].colour, doc.bodies[box.body].colour);
  const ev = createEvaluator(wasm, { fonts });
  const state = ev.build(doc);
  assert.deepEqual(state.issues, []);
  const part = state.bodies.get(box.body);
  const inlay = state.bodies.get(text.parts.inlay);
  ok(part);
  ok(inlay);
  const vBox = 60 * 30 * 4;
  // The pocket and the inlay are the same volume: they fill each other.
  assert.ok(Math.abs(part.volume() + inlay.volume() - vBox) < 0.05, `${part.volume()} + ${inlay.volume()}`);
  const ib = inlay.boundingBox();
  assert.ok(Math.abs(ib.max[2] - 4) < 1e-6 && Math.abs(ib.min[2] - 3.4) < 1e-6, "flush, 0.6 mm deep");
  assert.deepEqual(madeBodies(text), [text.parts.inlay]);
  // Deleting the text takes its inlay body too.
  const gone = removeFeature(doc, text.id);
  assert.equal(gone.bodies[text.parts.inlay], undefined);
  // Deleting the inlay body alone leaves the text as an engraving.
  const [left, how] = deleteBody(doc, text.parts.inlay);
  assert.equal(how, "remove");
  assert.equal(left.features.length, 3);
  ev.dispose();
});

test("text cut right through a plate keeps its counters with bridges", () => {
  let doc = emptyDoc();
  let plate;
  [doc, plate] = addFeature(doc, { type: "preset", preset: "tag", params: { shape: "rect", size: 120, height: 60, thick: 0.8, ring: "none" }, at: { o: [0, 0, 0], n: [0, 0, 1] } });
  const cut = (bridges) => {
    const [d] = addFeature(doc, { type: "preset", preset: "text", params: { text: "BOA", style: "engraved", through: true, bridges, size: 30 }, at: { o: [0, 0, 0.8], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: plate.id, key: "top" } }, target: plate.body });
    const ev = createEvaluator(wasm, { fonts });
    const state = ev.build(d);
    assert.deepEqual(state.issues, []);
    const pieces = state.bodies.get(plate.body).decompose().length;
    ev.dispose();
    return pieces;
  };
  // B has two counters, O and A one each: four loose islands without bridges.
  assert.equal(cut(false), 5);
  assert.equal(cut(true), 1);
});

test("letters and inlays go along when their part is moved, turned or deleted", async () => {
  const { companions } = await import("../state/editor.js");
  const { TEMPLATES, addTemplate } = await import("../model/templates.js");
  let [doc, name] = addTemplate(emptyDoc(), "pettag", [0, 0]);
  const tag = doc.features.find((f) => f.preset === "tag");
  const inlays = doc.features.filter((f) => f.preset === "text").map((f) => f.parts.inlay);
  assert.equal(inlays.length, 2);
  assert.deepEqual(companions(doc, null, tag.body).sort(), [...inlays].sort());
  // Nothing goes along with an inlay.
  assert.deepEqual(companions(doc, null, inlays[0]), []);
  // A keyring's letters go with its body.
  let ring;
  [doc, ring] = addTemplate(doc, "keyring", [0, 60]);
  assert.deepEqual(companions(doc, null, ring.body), [ring.parts.letters]);
  assert.ok(TEMPLATES.keyring.depth > 0);

  const ev = createEvaluator(wasm, { fonts });
  const before = ev.build(doc);
  assert.deepEqual(before.issues, []);
  const at = (state, id) => state.bodies.get(id).boundingBox();
  const was = inlays.map((id) => at(before, id));
  const tagWas = at(before, tag.body);
  [doc] = addFeature(doc, { type: "transform", body: tag.body, move: [20, -5, 0], rotate: [0, 0, 90], with: companions(doc, null, tag.body) });
  const after = ev.build(doc);
  assert.deepEqual(after.issues, []);
  // Turned a quarter about the tag's middle and moved: the inlays still sit in their pockets.
  const vTag = after.bodies.get(tag.body).volume() + inlays.reduce((v, id) => v + after.bodies.get(id).volume(), 0);
  const union = wasm.Manifold.union([after.bodies.get(tag.body), ...inlays.map((id) => after.bodies.get(id))]);
  assert.ok(Math.abs(union.volume() - vTag) < 0.05, "no overlap");
  const tagNow = at(after, tag.body);
  assert.ok(Math.abs((tagNow.max[0] - tagNow.min[0]) - (tagWas.max[1] - tagWas.min[1])) < 0.01, "turned");
  const midWas = [(tagWas.min[0] + tagWas.max[0]) / 2, (tagWas.min[1] + tagWas.max[1]) / 2];
  const midNow = [(tagNow.min[0] + tagNow.max[0]) / 2, (tagNow.min[1] + tagNow.max[1]) / 2];
  assert.ok(Math.abs(midNow[0] - midWas[0] - 20) < 0.01 && Math.abs(midNow[1] - midWas[1] + 5) < 0.01, "moved");
  for (const [i, id] of inlays.entries()) {
    const b = at(after, id);
    assert.ok(b.min[0] >= tagNow.min[0] - 1e-6 && b.max[0] <= tagNow.max[0] + 1e-6, "inlay inside the tag");
    assert.notDeepEqual(b, was[i]);
  }
  union.delete();
  ev.dispose();
  assert.ok(name);
});
