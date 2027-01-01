import test from "node:test";
import assert from "node:assert/strict";
import { PHOTO_EXTENSIONS, isPhoto, withPhotoExtension } from "./photos.js";
import { QUOTE_EXTENSIONS } from "../../api/quote-upload.js";

test("the upload route takes every photo type the form does", () => {
  for (const ext of PHOTO_EXTENSIONS) assert.ok(QUOTE_EXTENSIONS.includes(ext), ext);
});

test("isPhoto goes by the ending, in any case", () => {
  for (const name of ["IMG_0412.HEIC", "a.b.webp", "x.JPG"]) assert.ok(isPhoto(name), name);
  for (const name of ["part.stl", "logo.svg", "photo", "", undefined]) assert.ok(!isPhoto(name), String(name));
});

test("a photo without an ending gets one from its type, anything else is left alone", () => {
  assert.equal(withPhotoExtension(new File(["x"], "photo", { type: "image/jpeg" })).name, "photo.jpg");
  assert.equal(withPhotoExtension(new File(["x"], "scan", { type: "image/heic" })).name, "scan.heic");
  const named = new File(["x"], "a.png", { type: "image/png" });
  assert.equal(withPhotoExtension(named), named);
  const unknown = new File(["x"], "notes", { type: "text/plain" });
  assert.equal(withPhotoExtension(unknown), unknown);
});
