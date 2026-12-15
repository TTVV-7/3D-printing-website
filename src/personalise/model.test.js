import test from "node:test";
import assert from "node:assert/strict";
import { personalise as cfg } from "../../site.config.js";
import {
  newTextItem, newImageItem, isEmpty, coloursUsed, canUseColour, sizeWarning, faceLabel, summaryLines,
  personaliseForFiles, needsHandPricing,
} from "./model.js";

const text = (id, over = {}) => ({ ...newTextItem(id), text: "Hi", aspect: 0.3, thinnest: 0.05, ...over });

test("coloursUsed lists the part colour then distinct Colour-item colours", () => {
  const items = [
    text("a", { finish: "colour", colour: "black" }),
    text("b", { finish: "colour", colour: "black" }),
    text("c", { finish: "emboss", colour: "red" }),
    text("d", { finish: "colour", colour: "blue", text: "  " }),
  ];
  assert.deepEqual(coloursUsed("white", items), ["white", "black"]);
});

test("canUseColour caps a part at four colours", () => {
  const items = [
    text("a", { finish: "colour", colour: "black" }),
    text("b", { finish: "colour", colour: "red" }),
    text("c", { finish: "colour", colour: "blue" }),
    text("n", { finish: "colour", colour: "black" }),
  ];
  assert.equal(canUseColour("white", items, "n", "green", cfg), false);
  assert.equal(canUseColour("white", items, "c", "green", cfg), true);
  assert.equal(canUseColour("white", items, "n", "red", cfg), true);
});

test("sizeWarning flags short text, then thin details", () => {
  assert.match(sizeWarning({ widthMm: 10, aspect: 0.3, thinnest: 0.2 }, cfg), /4 mm/);
  assert.match(sizeWarning({ widthMm: 40, aspect: 0.3, thinnest: 0.01 }, cfg), /0\.8 mm/);
  assert.equal(sizeWarning({ widthMm: 40, aspect: 0.3, thinnest: 0.05 }, cfg), null);
});

test("faceLabel names the dominant axis with Z up and -Y front", () => {
  assert.equal(faceLabel([0, 0, 1]), "top");
  assert.equal(faceLabel([0, -0.9, 0.2]), "front");
  assert.equal(faceLabel([-1, 0, 0]), "left");
});

test("summaryLines describes the part colour and each item", () => {
  const items = [text("a", { text: "Freddie", widthMm: 40.4, point: [0, 0, 0], normal: [0, -1, 0] })];
  assert.deepEqual(summaryLines("tag.stl", "white", items, cfg), [
    "Personalise tag.stl: part colour White",
    '- text "Freddie" (Pacifico), embossed, ~40 mm wide, rotated 0°, front',
  ]);
});

test("summaryLines describes image items in their colour, and unplaced items", () => {
  const img = {
    ...newImageItem("i", { fileName: "logo.png", aspect: 1, thinnest: 0.1 }),
    finish: "colour", colour: "black", widthMm: 25, rotationDeg: 15,
  };
  assert.deepEqual(summaryLines("a.stl", "white", [img], cfg).slice(1), [
    "- image logo.png, colour Black, ~25 mm wide, rotated 15°, not placed",
  ]);
});

test("empty text items are left out entirely", () => {
  assert.equal(isEmpty(newTextItem("x")), true);
  assert.deepEqual(summaryLines("a.stl", "white", [newTextItem("x")], cfg), []);
});

test("personaliseForFiles keeps only models still attached that have real items", () => {
  const kept = { name: "a.stl" }, gone = { name: "b.stl" }, blank = { name: "c.stl" };
  const parts = [
    { key: "a", file: kept },
    { key: "b", file: gone },
    { key: "c", file: blank },
  ];
  const value = (items) => ({ partColour: "white", items, art: {} });
  const out = personaliseForFiles([kept, blank], parts, {
    a: value([text("1", { text: "Hi" })]),
    b: value([text("2", { text: "Hi" })]),
    c: value([newTextItem("3")]),
  });
  assert.deepEqual(out.map((e) => e.part.key), ["a"]);
  assert.equal(out[0].file, kept);
});

test("needsHandPricing ignores personalise attachments", () => {
  const IMAGES = [".jpg", ".png"];
  assert.equal(needsHandPricing({ name: "logo.svg", kind: "personalise" }, IMAGES), false);
  assert.equal(needsHandPricing({ name: "logo.svg" }, IMAGES), true);
  assert.equal(needsHandPricing({ name: "photo.png" }, IMAGES), false);
  assert.equal(needsHandPricing({ name: "a.stl", estimate: { price: [1, 2] } }, IMAGES), false);
  assert.equal(needsHandPricing({ name: "a.stl", estimate: { error: "x" } }, IMAGES), true);
});

import { withTimeout } from "./model.js";

test("withTimeout settles when the promise hangs", async () => {
  const hang = new Promise(() => {});
  const t0 = Date.now();
  assert.equal(await withTimeout(hang, 50, "late"), "late");
  assert.ok(Date.now() - t0 < 500);
  assert.equal(await withTimeout(Promise.resolve("ok"), 50, "late"), "ok");
});
