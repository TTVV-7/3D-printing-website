import test from "node:test";
import assert from "node:assert/strict";
import {
  addEntities, addFeature, colourAllowed, coloursUsed, deleteBody, dependents, emptyDoc, lastMoveOf,
  madeBody, paintFace, readDoc, removeEntities, removeFeature, setBands, setBody, summary, updateEntity,
} from "./doc.js";

const sketchAndExtrude = () => {
  let doc = emptyDoc("Bracket");
  let sk, ex;
  [doc, sk] = addFeature(doc, { type: "sketch", at: { base: "XY" }, entities: [] });
  [doc, ex] = addFeature(doc, { type: "extrude", sketch: sk.id, regions: null, distance: 10, mode: "new" });
  return { doc, sk, ex };
};

test("a new extrude makes a body, named and white", () => {
  const { doc, ex } = sketchAndExtrude();
  assert.equal(ex.name, "Extrude 1");
  assert.equal(madeBody(ex), "b1");
  assert.deepEqual(doc.bodies.b1, { name: "Part 1", colour: "white" });
  assert.deepEqual(doc.seq, { f: 2, b: 1, e: 0 });
});

test("removing the feature that made a body removes the body", () => {
  const { doc, ex } = sketchAndExtrude();
  const next = removeFeature(doc, ex.id);
  assert.equal(next.features.length, 1);
  assert.equal(next.bodies.b1, undefined);
});

test("dependents finds the extrude on a sketch and the features on a body", () => {
  let { doc, sk, ex } = sketchAndExtrude();
  let hole;
  [doc, hole] = addFeature(doc, { type: "preset", preset: "dowel", params: {}, at: { o: [0, 0, 10], n: [0, 0, 1], ref: { feature: ex.id, key: "end" } }, target: "b1" });
  assert.deepEqual(dependents(doc, sk.id).map((f) => f.id), [ex.id]);
  assert.deepEqual(dependents(doc, ex.id).map((f) => f.id), [hole.id]);
  assert.deepEqual(dependents(doc, hole.id), []);
});

test("deleting a body takes out its feature when nothing uses it, else adds a Remove", () => {
  let { doc, ex } = sketchAndExtrude();
  const [plain, how] = deleteBody(doc, "b1");
  assert.equal(how, "feature");
  assert.equal(plain.features.length, 1);
  [doc] = addFeature(doc, { type: "preset", preset: "magnet", params: {}, at: { o: [0, 0, 10], n: [0, 0, 1], ref: { feature: ex.id, key: "end" } }, target: "b1" });
  const [kept, how2] = deleteBody(doc, "b1");
  assert.equal(how2, "remove");
  assert.equal(kept.features.at(-1).type, "remove");
  assert.equal(kept.features.at(-1).body, "b1");
});

test("a copy takes its own body in the colour of the original", () => {
  let { doc } = sketchAndExtrude();
  doc = setBody(doc, "b1", { colour: "red" });
  let copy;
  [doc, copy] = addFeature(doc, { type: "transform", body: "b1", move: [30, 0, 0], rotate: [0, 0, 0], copy: true });
  assert.equal(copy.copy, "b2");
  assert.equal(doc.bodies.b2.colour, "red");
  assert.equal(copy.name, "Copy 1");
  assert.equal(doc.bodies.b2.name, "Part 1 copy");
});

test("four colours at most", () => {
  let doc = emptyDoc();
  for (const [i, colour] of ["white", "red", "blue", "black"].entries()) {
    [doc] = addFeature(doc, { type: "box", size: [10, 10, 10], at: { o: [i * 20, 0, 0], n: [0, 0, 1] }, mode: "new" });
    doc = setBody(doc, `b${i + 1}`, { colour });
  }
  [doc] = addFeature(doc, { type: "box", size: [10, 10, 10], at: { o: [100, 0, 0], n: [0, 0, 1] }, mode: "new" });
  assert.deepEqual(coloursUsed(doc).sort(), ["black", "blue", "red", "white"]);
  assert.equal(colourAllowed(doc, "b5", "green"), false);
  assert.equal(colourAllowed(doc, "b5", "red"), true);
  // b4 is the only black one, so it can change to a fifth colour's place.
  assert.equal(colourAllowed(doc, "b4", "green"), true);
});

test("dragging a body again merges into its last move", () => {
  let { doc } = sketchAndExtrude();
  let mv;
  [doc, mv] = addFeature(doc, { type: "transform", body: "b1", move: [5, 0, 0], rotate: [0, 0, 0] });
  assert.equal(lastMoveOf(doc, "b1")?.id, mv.id);
  assert.equal(lastMoveOf(doc, "b2"), null);
});

test("sketch entities get ids, change and go", () => {
  let { doc, sk } = sketchAndExtrude();
  let made;
  [doc, made] = addEntities(doc, sk.id, [{ kind: "rect", a: [0, 0], b: [20, 10] }, { kind: "circle", c: [10, 5], r: 2 }]);
  assert.deepEqual(made.map((e) => e.id), ["e1", "e2"]);
  doc = updateEntity(doc, sk.id, { ...made[1], r: 3 });
  assert.equal(doc.features[0].entities[1].r, 3);
  doc = removeEntities(doc, sk.id, ["e1"]);
  assert.deepEqual(doc.features[0].entities.map((e) => e.id), ["e2"]);
});

test("readDoc opens a saved design and refuses anything else", () => {
  const { doc } = sketchAndExtrude();
  const back = readDoc(JSON.stringify(doc));
  assert.deepEqual(back.features, doc.features);
  assert.throws(() => readDoc({ hello: 1 }), /isn't a Print Yours design/);
  assert.throws(() => readDoc({ ...doc, version: 99 }), /newer version/);
  assert.throws(() => readDoc({ ...doc, features: [doc.features[0], doc.features[0]] }), /damaged/);
  assert.equal(readDoc({ ...doc, clearance: 5 }).clearance, 1);
});

test("summary says the size, colours and presets", () => {
  let { doc, ex } = sketchAndExtrude();
  [doc] = addFeature(doc, { type: "preset", preset: "tapped-hole", params: { size: "M8", depth: 12 }, at: { o: [0, 0, 10], n: [0, 0, 1], ref: { feature: ex.id, key: "end" } }, target: "b1" });
  [doc] = addFeature(doc, { type: "preset", preset: "tapped-hole", params: { size: "M8", depth: 12 }, at: { o: [5, 0, 10], n: [0, 0, 1], ref: { feature: ex.id, key: "end" } }, target: "b1" });
  doc = setBody(doc, "b1", { colour: "orange" });
  const built = [{ id: "b1", bbox: { min: [-10, -5, 0], max: [10, 5, 10] } }];
  const text = summary(doc, built, [{ key: "orange", name: "Orange" }]);
  assert.match(text, /1 part, 20 × 10 × 10 mm overall, in Orange/);
  assert.match(text, /M8 threaded hole, 12 mm deep \(0.2 mm clearance\) \(× 2\)/);
});

test("colour by layer counts each band's colour toward the four", async () => {
  const { setBands, bodyColours } = await import("./doc.js");
  let doc = emptyDoc();
  doc = { ...doc, bodies: { b1: { name: "A", colour: "white" }, b2: { name: "B", colour: "black" } } };
  doc = setBands(doc, "b1", [{ at: 20, colour: "blue" }, { at: 5, colour: "red" }, { at: 20, colour: "green" }]);
  assert.deepEqual(doc.bodies.b1.bands, [{ at: 5, colour: "red" }, { at: 20, colour: "blue" }]);
  assert.deepEqual(bodyColours(doc.bodies.b1), ["white", "red", "blue"]);
  assert.deepEqual(coloursUsed(doc).sort(), ["black", "blue", "red", "white"]);
  assert.equal(colourAllowed(doc, "b2", "green"), true); // black -> green, still four
  assert.equal(colourAllowed(doc, "b1", "green", undefined, 0), true); // red -> green
  assert.equal(colourAllowed(doc, "b1", "green", undefined, 2), false); // a fifth
  assert.equal(setBands(doc, "b1", []).bodies.b1.bands, undefined);
});

test("a face painted in the part's own colour stays painted when the part changes colour by layer", () => {
  let { doc, ex } = sketchAndExtrude();
  const face = { feature: ex.id, key: "top" };
  // A plain part: its own colour is no paint.
  assert.equal(paintFace(doc, ex.body, face, doc.bodies[ex.body].colour).bodies[ex.body].paint, undefined);
  // Coloured by layer, the top band is red, so a white top is paint.
  doc = setBands(doc, ex.body, [{ at: 5, colour: "red" }]);
  const painted = paintFace(doc, ex.body, face, doc.bodies[ex.body].colour);
  assert.deepEqual(painted.bodies[ex.body].paint, [{ feature: ex.id, key: "top", colour: doc.bodies[ex.body].colour }]);
});
