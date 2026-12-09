// A design: what the editor saves, undoes and sends with a quote. Plain JSON,
// changed only by the functions here (each returns a new doc), so undo can
// keep old ones and the kernel can tell what changed.
//
//   {
//     format: "printyours-design", version: 1,
//     name, clearance (mm a side for holes, nuts and pockets),
//     features: [ ... ]   in order (kernel/evaluate.js says what each does)
//     bodies: { b1: { name, colour, bands? } }   colour: a filament key (site.config.js)
//       bands: [{ at, colour }]  colour by layer: from `at` mm above the
//       body's lowest point up, it prints in that colour (sorted by at)
//     seq: { f, b, e }    the last ids handed out
//   }
//
// A feature makes at most one body of its own (`body`), except a preset with
// parts (lettering.js): an inlay or a keyring's letters are bodies too, kept
// in `parts: { key: bodyId }` so each can have its own colour.

import { PRESETS, presetMode, presetParams, presetParts } from "../kernel/presets.js";
import { ENTITY_NAMES } from "../kernel/sketch.js";

export const FORMAT = "printyours-design";
export const VERSION = 1;
export const MAX_COLOURS = 4;
export const DEFAULT_COLOUR = "white";
export const BED = { x: 256, y: 256, z: 256 };

export function emptyDoc(name = "Untitled part") {
  return { format: FORMAT, version: VERSION, name, clearance: 0.2, features: [], bodies: {}, seq: { f: 0, b: 0, e: 0 } };
}

// A fresh id of a kind ('f' feature, 'b' body, 'e' sketch entity): [doc, id].
export function takeId(doc, kind) {
  const n = (doc.seq?.[kind] ?? 0) + 1;
  return [{ ...doc, seq: { ...doc.seq, [kind]: n } }, `${kind}${n}`];
}

const KIND_NAMES = { sketch: "Sketch", extrude: "Extrude", box: "Box", cylinder: "Cylinder", sphere: "Sphere", transform: "Move", boolean: "Combine", remove: "Remove" };

// A name for a new feature: "Extrude 3", or the preset's ("Bolt 2").
export function newFeatureName(doc, feature) {
  const base = feature.type === "preset" ? PRESETS[feature.preset]?.name ?? "Preset" : feature.type === "transform" && feature.copy ? "Copy" : KIND_NAMES[feature.type] ?? "Feature";
  const taken = new Set(doc.features.map((f) => f.name));
  for (let i = 1; ; i++) if (!taken.has(`${base} ${i}`)) return `${base} ${i}`;
}

// A new body's name: "Part 3" from an extrude, the feature's own from a shape
// or a preset ("Bolt 1"), "Bracket copy" from a copy.
function bodyName(f, bodyId, source) {
  if (f.type === "transform") return `${source?.name ?? "Part"} copy`.slice(0, 60);
  if (f.type === "extrude") return `Part ${bodyId.slice(1)}`;
  return f.name;
}

// A body for a feature that has none yet (an extrude switched to New body):
// [doc, feature].
export function withBody(doc, f) {
  if (f.body && doc.bodies[f.body]) return [doc, f];
  const [next, bodyId] = takeId(doc, "b");
  const g = { ...f, body: bodyId };
  return [{ ...next, bodies: { ...next.bodies, [bodyId]: { name: bodyName(g, bodyId, null), colour: DEFAULT_COLOUR } } }, g];
}

// Bodies for the parts a preset makes besides its main one (an inlay, a
// keyring's letters), where it has none yet: [doc, feature]. A part keeps
// its body (and colour) when it's switched off and on again. Each takes the
// part's colour if the four-colour limit allows, else one already in use.
export function withParts(doc, f) {
  const wanted = f.type === "preset" ? presetParts(f.preset, f.params) : [];
  let next = doc;
  let parts = f.parts ?? null;
  for (const part of wanted) {
    if (parts?.[part.key] && next.bodies[parts[part.key]]) continue;
    let bodyId;
    [next, bodyId] = takeId(next, "b");
    const used = coloursUsed(next);
    // Not the colour of the body it's on or in, or it wouldn't show.
    const beside = next.bodies[f.body ?? f.target]?.colour;
    const want = part.colour !== beside ? part.colour : beside === "white" ? "black" : "white";
    const colour = used.includes(want) || used.length < MAX_COLOURS ? want : used.find((c) => c !== beside) ?? DEFAULT_COLOUR;
    next = { ...next, bodies: { ...next.bodies, [bodyId]: { name: `${f.name} ${part.name}`.slice(0, 60), colour: colour ?? DEFAULT_COLOUR } } };
    parts = { ...(parts ?? {}), [part.key]: bodyId };
  }
  return parts === (f.parts ?? null) ? [doc, f] : [next, { ...f, parts }];
}

// Adds a feature (given without an id) at `index` (the end by default), and a
// body for it if it makes one. [doc, feature].
export function addFeature(doc, feature, index = doc.features.length) {
  let next = doc;
  let id;
  [next, id] = takeId(next, "f");
  let f = { ...feature, id, name: feature.name ?? newFeatureName(doc, feature) };
  const makesBody = f.type === "transform" ? f.copy === true : modeOf(f) === "new";
  if (makesBody) {
    let bodyId;
    [next, bodyId] = takeId(next, "b");
    if (f.type === "transform") f = { ...f, copy: bodyId };
    else f = { ...f, body: bodyId };
    const source = f.type === "transform" ? next.bodies[f.body] : null;
    next = { ...next, bodies: { ...next.bodies, [bodyId]: { name: bodyName(f, bodyId, source), colour: source?.colour ?? DEFAULT_COLOUR } } };
  }
  [next, f] = withParts(next, f);
  const features = [...next.features];
  features.splice(index, 0, f);
  return [{ ...next, features }, f];
}

export function updateFeature(doc, id, patch) {
  return { ...doc, features: doc.features.map((f) => (f.id === id ? { ...f, ...patch } : f)) };
}

export function findFeature(doc, id) {
  return doc.features.find((f) => f.id === id) ?? null;
}

// What a feature does to the bodies: 'new', 'join', 'cut' or 'intersect'. A
// preset's comes from its parameters (a dowel hole cuts, a pin is its own).
export function modeOf(f) {
  if (!f) return null;
  if (f.type === "preset") return f.mode ?? presetMode(f.preset, presetParams(f.preset, f.params));
  if (["extrude", "box", "cylinder", "sphere"].includes(f.type)) return f.mode ?? "new";
  return null;
}

// The body a feature makes, if it makes one: a new extrude, shape or preset,
// or a move's copy.
export function madeBody(f) {
  if (!f) return null;
  if (f.type === "transform") return typeof f.copy === "string" ? f.copy : null;
  return modeOf(f) === "new" && f.body ? f.body : null;
}

// The bodies a preset's parts make as it stands (an inlay, a keyring's
// letters).
export function partBodies(f) {
  if (f?.type !== "preset" || !f.parts) return [];
  return presetParts(f.preset, f.params).map((p) => f.parts[p.key]).filter(Boolean);
}

// Every body a feature makes: its own and its parts'.
export function madeBodies(f) {
  const own = madeBody(f);
  return own ? [own, ...partBodies(f)] : partBodies(f);
}

// The feature that makes a body.
export function makerOf(doc, bodyId) {
  return doc.features.find((f) => madeBodies(f).includes(bodyId)) ?? null;
}

// Takes a feature out, and the bodies it made if nothing else makes them.
export function removeFeature(doc, id) {
  const gone = findFeature(doc, id);
  if (!gone) return doc;
  const features = doc.features.filter((f) => f.id !== id);
  const made = [...madeBodies(gone), ...Object.values(gone.parts ?? {})].filter((b) => !features.some((f) => madeBodies(f).includes(b) || Object.values(f.parts ?? {}).includes(b)));
  if (!made.length) return { ...doc, features };
  const bodies = { ...doc.bodies };
  for (const b of made) delete bodies[b];
  return { ...doc, features, bodies };
}

// The features that use one: an extrude its sketch, anything on its faces,
// anything that works on a body it makes. For "deleting this breaks...".
export function dependents(doc, id) {
  const f = findFeature(doc, id);
  if (!f) return [];
  const made = madeBodies(f);
  return doc.features.filter((g) => g.id !== id && (
    g.sketch === id ||
    g.at?.ref?.feature === id ||
    made.some((b) => g.target === b || (g.body === b && madeBody(g) !== b) || g.tools?.includes(b))
  ));
}

// Deletes a body: the feature that made it goes, if nothing else uses it;
// otherwise (or for a part, such as an inlay, whose feature also does other
// things) a Remove feature takes the body away from there on. [doc, how]
// with how 'feature' or 'remove'.
export function deleteBody(doc, bodyId) {
  const maker = makerOf(doc, bodyId);
  if (maker && madeBody(maker) === bodyId && !dependents(doc, maker.id).length) return [removeFeature(doc, maker.id), "feature"];
  const [next] = addFeature(doc, { type: "remove", body: bodyId });
  return [next, "remove"];
}

export function renameFeature(doc, id, name) {
  return updateFeature(doc, id, { name: String(name).slice(0, 60) || findFeature(doc, id)?.name });
}

export function setBody(doc, bodyId, patch) {
  if (!doc.bodies[bodyId]) return doc;
  return { ...doc, bodies: { ...doc.bodies, [bodyId]: { ...doc.bodies[bodyId], ...patch } } };
}

// Every colour a body prints in: its own, then its layer bands'.
export function bodyColours(info) {
  return [info?.colour ?? DEFAULT_COLOUR, ...(info?.bands ?? []).map((b) => b.colour)];
}

// The filament colours in use by bodies that exist (`live`: body ids built).
export function coloursUsed(doc, live = Object.keys(doc.bodies)) {
  return [...new Set(live.flatMap((b) => bodyColours(doc.bodies[b])))];
}

// Can body `bodyId` take colour `key` without going past the printer's four?
// `band`: which of its layer bands gets it (left out: the body's own colour).
export function colourAllowed(doc, bodyId, key, live = Object.keys(doc.bodies), band = null) {
  const colours = new Set(live.filter((b) => b !== bodyId).flatMap((b) => bodyColours(doc.bodies[b])));
  const own = bodyColours(doc.bodies[bodyId]);
  own[band === null ? 0 : band + 1] = key;
  for (const c of own) colours.add(c);
  return colours.size <= MAX_COLOURS;
}

// A body's layer bands, tidied: numbers above 0, sorted, one per height,
// at most three (four colours in all).
export function cleanBands(bands) {
  if (!Array.isArray(bands)) return [];
  const out = [];
  for (const b of [...bands].filter((b) => b && Number.isFinite(b.at) && b.at > 0 && typeof b.colour === "string").sort((x, y) => x.at - y.at)) {
    const at = Math.round(b.at * 100) / 100;
    if (out.length && Math.abs(out[out.length - 1].at - at) < 0.01) continue;
    out.push({ at, colour: b.colour });
  }
  return out.slice(0, MAX_COLOURS - 1);
}

export function setBands(doc, bodyId, bands) {
  const clean = cleanBands(bands);
  if (!doc.bodies[bodyId]) return doc;
  const { bands: _, ...rest } = doc.bodies[bodyId];
  return { ...doc, bodies: { ...doc.bodies, [bodyId]: clean.length ? { ...rest, bands: clean } : rest } };
}

// The last transform of a body, if it's the last feature (dragging a body a
// few times makes one move, not many).
export function lastMoveOf(doc, bodyId) {
  const last = doc.features[doc.features.length - 1];
  return last?.type === "transform" && last.body === bodyId && !last.copy ? last : null;
}

// --- sketches ------------------------------------------------------------------

export function addEntities(doc, sketchId, entities) {
  let next = doc;
  const made = [];
  for (const e of entities) {
    let id;
    [next, id] = takeId(next, "e");
    made.push({ ...e, id });
  }
  const sk = findFeature(next, sketchId);
  return [updateFeature(next, sketchId, { entities: [...(sk?.entities ?? []), ...made] }), made];
}

export function updateEntity(doc, sketchId, entity) {
  const sk = findFeature(doc, sketchId);
  return updateFeature(doc, sketchId, { entities: sk.entities.map((e) => (e.id === entity.id ? entity : e)) });
}

export function removeEntities(doc, sketchId, ids) {
  const sk = findFeature(doc, sketchId);
  const drop = new Set(ids);
  return updateFeature(doc, sketchId, { entities: sk.entities.filter((e) => !drop.has(e.id)) });
}

export const entityName = (e, i) => `${ENTITY_NAMES[e.kind] ?? "Curve"} ${i + 1}`;

// --- reading and checking ----------------------------------------------------

// A design read from a file or storage, checked enough to open safely: the
// right format, lists where lists go, ids unique. Throws with a plain reason.
export function readDoc(json) {
  const d = typeof json === "string" ? JSON.parse(json) : json;
  if (!d || d.format !== FORMAT) throw new Error("This isn't a Print Yours design.");
  if (d.version > VERSION) throw new Error("This design is from a newer version of the editor.");
  if (!Array.isArray(d.features)) throw new Error("This design has no history.");
  const ids = new Set();
  for (const f of d.features) {
    if (!f || typeof f.id !== "string" || typeof f.type !== "string") throw new Error("This design's history is damaged.");
    if (ids.has(f.id)) throw new Error("This design's history is damaged.");
    ids.add(f.id);
    if (f.type === "sketch" && !Array.isArray(f.entities)) throw new Error("A sketch in this design is damaged.");
  }
  return {
    ...emptyDoc(),
    ...d,
    name: String(d.name ?? "Untitled part").slice(0, 80),
    clearance: Number.isFinite(d.clearance) ? Math.min(1, Math.max(0, d.clearance)) : 0.2,
    bodies: d.bodies && typeof d.bodies === "object" ? readBodies(d.bodies) : {},
    seq: { f: 0, b: 0, e: 0, ...(d.seq ?? {}) },
  };
}

function readBodies(bodies) {
  const out = {};
  for (const [id, b] of Object.entries(bodies)) {
    if (!b || typeof b !== "object") continue;
    const { bands, ...rest } = b;
    const clean = cleanBands(bands);
    out[id] = clean.length ? { ...rest, bands: clean } : rest;
  }
  return out;
}

// What a design is, in words, for the quote's details box: its bodies and
// colours, its size and the presets in it ("M8 × 1.25 bolt, 30 mm").
export function summary(doc, built, filaments = []) {
  const name = (key) => filaments.find((f) => f.key === key)?.name ?? key;
  const lines = [];
  const bodies = (built ?? []).filter((b) => !b.empty);
  if (bodies.length) {
    const min = [0, 1, 2].map((i) => Math.min(...bodies.map((b) => b.bbox.min[i])));
    const max = [0, 1, 2].map((i) => Math.max(...bodies.map((b) => b.bbox.max[i])));
    const size = max.map((v, i) => Math.round((v - min[i]) * 10) / 10);
    const colours = [...new Set(bodies.flatMap((b) => bodyColours(doc.bodies[b.id]).map(name)))];
    lines.push(`Designed in the Print Yours editor: ${bodies.length === 1 ? "1 part" : `${bodies.length} parts`}, ${size.join(" × ")} mm overall, in ${colours.join(", ")}.`);
    for (const b of bodies) {
      const info = doc.bodies[b.id];
      if (!info?.bands?.length) continue;
      lines.push(`Colour by layer on ${info.name}: ${name(info.colour ?? DEFAULT_COLOUR)} from the bottom, ${info.bands.map((x) => `${name(x.colour)} from ${x.at} mm`).join(", ")}.`);
    }
  }
  const presets = doc.features.filter((f) => f.type === "preset" && PRESETS[f.preset]);
  if (presets.length) {
    const counts = new Map();
    for (const f of presets) {
      const text = PRESETS[f.preset].describe(presetParams(f.preset, f.params), doc.clearance);
      counts.set(text, (counts.get(text) ?? 0) + 1);
    }
    lines.push(`Presets: ${[...counts].map(([t, n]) => (n > 1 ? `${t} (× ${n})` : t)).join("; ")}.`);
  }
  return lines.join("\n");
}
