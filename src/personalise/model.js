// Rules for the text and image items a customer adds to an uploaded model:
// which colours a part uses, size warnings for a 0.4 mm nozzle, and the
// plain-text summary that goes with the quote request. No DOM, no three.js.
//
// An item's `point` / `normal` are in the model file's own coordinates (Z up),
// `aspect` is height / width of its artwork, and `thinnest` its thinnest
// stroke as a fraction of its width.

export function newTextItem(id) {
  return {
    id, type: "text", text: "", font: "Pacifico",
    finish: "emboss", colour: "black", widthMm: 30, rotationDeg: 0,
    point: null, normal: null, aspect: 0.3, thinnest: 0.05,
  };
}

export function newImageItem(id, { fileName, aspect, thinnest }) {
  return {
    id, type: "image", fileName,
    finish: "emboss", colour: "black", widthMm: 30, rotationDeg: 0,
    point: null, normal: null, aspect, thinnest,
  };
}

export const isEmpty = (item) => item.type === "text" && !item.text?.trim();

export function coloursUsed(partColour, items) {
  const keys = [partColour];
  for (const it of items) {
    if (isEmpty(it) || it.finish !== "colour") continue;
    if (!keys.includes(it.colour)) keys.push(it.colour);
  }
  return keys;
}

// Would giving item `itemId` the colour `key` keep the part within the limit?
export function canUseColour(partColour, items, itemId, key, cfg) {
  const next = items.map((it) => (it.id === itemId ? { ...it, finish: "colour", colour: key, text: it.text || "x" } : it));
  return coloursUsed(partColour, next).length <= cfg.maxColours;
}

export function sizeWarning(item, cfg) {
  if (item.widthMm * item.aspect < cfg.minTextMm && item.type !== "image") {
    return `Text under ${cfg.minTextMm} mm tall may not print cleanly`;
  }
  if (item.widthMm * item.thinnest < cfg.minDetailMm) {
    return `Some details are thinner than ${cfg.minDetailMm} mm and may not print`;
  }
  return null;
}

export function faceLabel([x, y, z]) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (az >= ax && az >= ay) return z >= 0 ? "top" : "bottom";
  if (ay >= ax) return y <= 0 ? "front" : "back";
  return x >= 0 ? "right" : "left";
}

export function colourName(key, cfg) {
  if (key === cfg.other.key) return cfg.other.name;
  return [...cfg.filaments, ...(cfg.moreFilaments ?? [])].find((f) => f.key === key)?.name ?? key;
}

export function summaryLines(fileName, partColour, items, cfg) {
  const real = items.filter((it) => !isEmpty(it));
  if (!real.length) return [];
  return [
    `Personalise ${fileName}: part colour ${colourName(partColour, cfg)}`,
    ...real.map((it) => {
      const what = it.type === "text" ? `text "${it.text.trim()}" (${it.font})` : `image ${it.fileName}`;
      const finish = it.finish === "colour" ? `colour ${colourName(it.colour, cfg)}` : "embossed";
      const where = it.point && it.normal ? faceLabel(it.normal) : "not placed";
      return `- ${what}, ${finish}, ~${Math.round(it.widthMm)} mm wide, rotated ${Math.round(it.rotationDeg)}°, ${where}`;
    }),
  ];
}

// Models to send personalisation for: still attached, with something on them.
// `personalise` is {[partKey]: {partColour, items, art}}.
export function personaliseForFiles(files, parts, personalise) {
  return parts
    .filter((part) => files.includes(part.file))
    .map((part) => ({ file: part.file, part, value: personalise[part.key] }))
    .filter(({ value }) => value?.items?.some((it) => !isEmpty(it)));
}

// Does this uploaded file leave the instant estimate incomplete? Personalise
// snapshots and artwork never do; photos don't; models do only if unreadable.
export function needsHandPricing(file, imageExtensions) {
  if (file.kind === "personalise") return false;
  if (file.estimate) return Boolean(file.estimate.error);
  return !imageExtensions.some((x) => file.name.toLowerCase().endsWith(x));
}

// `promise`, or `fallback` once `ms` have passed without it settling.
export function withTimeout(promise, ms, fallback) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((resolve) => (timer = setTimeout(() => resolve(fallback), ms))),
  ]);
}
