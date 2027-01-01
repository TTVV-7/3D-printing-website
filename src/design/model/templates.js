// Ready-made starts: the name keyring, pet tag and stencil that
// design.printyours.ca has been making, as ordinary features here, so every
// word and number in them stays editable and more can be added round them.
// Each is laid out about a point on the bed, [x, y], and takes about
// width × depth of it.

import { addFeature, setBody } from "./doc.js";

const flat = ([x, y]) => ({ o: [x, y, 0], n: [0, 0, 1], x: [1, 0, 0] });

// On a preset's top (or bottom) face at height z: the bottom one turned so
// its lettering reads the right way up when the tag is flipped over.
const onTop = (f, [x, y], z) => ({ o: [x, y, z], n: [0, 0, 1], x: [1, 0, 0], ref: { feature: f.id, key: "top" } });
const onBottom = (f, [x, y]) => ({ o: [x, y, 0], n: [0, 0, -1], x: [-1, 0, 0], ref: { feature: f.id, key: "bottom" } });

const colour = (doc, bodyId, key) => (bodyId ? setBody(doc, bodyId, { colour: key }) : doc);

export const TEMPLATES = {
  keyring: {
    name: "Name keyring",
    blurb: "A name welded into one piece, its letters raised in a second colour.",
    width: 80,
    depth: 20,
    add(doc, at) {
      let [d, ring] = addFeature(doc, { type: "preset", preset: "keyring", name: "Name keyring", params: { text: "Freddie", font: "sans" }, at: flat(at) });
      d = colour(d, ring.body, "blue");
      d = colour(d, ring.parts?.letters, "white");
      return [d, ring];
    },
  },
  pettag: {
    name: "Pet tag",
    blurb: "A bone with the name inlaid on the front and a phone number on the back.",
    width: 45,
    depth: 30,
    add(doc, at) {
      let [d, tag] = addFeature(doc, { type: "preset", preset: "tag", name: "Pet tag", params: { shape: "bone", thick: 3 }, at: flat(at) });
      d = colour(d, tag.body, "red");
      let name, phone;
      [d, name] = addFeature(d, {
        type: "preset", preset: "text", name: "Name",
        params: { text: "Biscuit", font: "rounded", style: "inlay", size: 8, width: 30, depth: 0.6 },
        at: onTop(tag, at, 3), target: tag.body,
      });
      d = colour(d, name.parts?.inlay, "white");
      [d, phone] = addFeature(d, {
        type: "preset", preset: "text", name: "Phone number",
        params: { text: "555 214 8890", font: "sans", style: "inlay", size: 4.5, width: 30, depth: 0.6 },
        at: onBottom(tag, at), target: tag.body,
      });
      d = colour(d, phone.parts?.inlay, "white");
      return [d, name];
    },
  },
  stencil: {
    name: "Stencil",
    blurb: "A thin plate with a word cut through it, bridges holding the middles of the letters in.",
    width: 120,
    depth: 60,
    add(doc, at) {
      let [d, plate] = addFeature(doc, { type: "preset", preset: "tag", name: "Stencil", params: { shape: "rect", size: 120, height: 60, corner: 4, thick: 0.8, ring: "none" }, at: flat(at) });
      d = colour(d, plate.body, "orange");
      let word;
      [d, word] = addFeature(d, {
        type: "preset", preset: "text", name: "Word",
        params: { text: "SHOP", font: "sans", style: "engraved", through: true, bridges: true, size: 32, width: 104 },
        at: onTop(plate, at, 0.8), target: plate.body,
      });
      return [d, word];
    },
  },
};

// A template added to a design about [x, y]: [doc, the feature with its
// words, to select so they can be changed].
export function addTemplate(doc, key, at = [0, 0]) {
  return TEMPLATES[key].add(doc, at);
}
