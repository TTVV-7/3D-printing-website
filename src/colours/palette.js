import { personalise as cfg } from "../../site.config.js";

export const FILAMENTS = [...cfg.filaments, ...cfg.moreFilaments];
export const MAX_COLOURS = cfg.maxColours;
// A colour that isn't in the list is its own hex code, e.g. "#ff88aa".
export const isCustom = (key) => /^#[0-9a-f]{6}$/i.test(key ?? "");
export const hexOf = (key) => (isCustom(key) ? key : FILAMENTS.find((f) => f.key === key)?.hex ?? "#b9bec6");
export const nameOf = (key) => (isCustom(key) ? `Custom ${key.toUpperCase()}` : FILAMENTS.find((f) => f.key === key)?.name ?? "Any colour");
// Whether dark marks show up better on it than white ones.
export const isLight = (key) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hexOf(key).slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 165;
};

// `value` is one model's choice: { mode, base, areas: {[id]: colour key}, ask }.
// mode is "one", "parts" (coloured by hand) or "claude". An empty colour key
// means any colour will do. `free` (free.js) is a painting that ignores the
// areas; where there is one it's used instead of `base` and `areas`.
export const EMPTY_COLOUR = { mode: "one", base: "", areas: {}, ask: "" };
export const isFree = (v) => Boolean(v.free) && v.mode !== "one";
export const areaColour = (v, id) => (v.mode === "one" ? v.base : v.areas[id] ?? v.base);

// The colours a model uses, in filament order, most-used first unless painted freely: [{ key, areas }].
export function coloursOf(v, count) {
  if (isFree(v)) return v.free.colours.map((key) => ({ key, areas: 1 }));
  if (v.mode === "one" || !count) return [{ key: v.base, areas: count || 1 }];
  const n = new Map();
  for (let i = 0; i < count; i++) {
    const k = areaColour(v, i);
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].map(([key, areas]) => ({ key, areas })).sort((a, b) => b.areas - a.areas);
}

// A finished painting never needs more filaments than the printer holds: with
// all of them used, whatever wasn't painted takes the most-used colour.
export function settle(v, count) {
  if (isFree(v)) return v;
  const used = coloursOf(v, count);
  if (used.length <= MAX_COLOURS || v.base) return v;
  return { ...v, base: used.find((c) => c.key).key };
}

// Which filament (1-4) each area prints in, and the colour of each filament.
// The numbers don't depend on which colours were picked, so swapping red for
// blue leaves the file, and its price, as they were.
export function filamentsOf(v, count) {
  const keys = coloursOf(v, count).map((c) => c.key);
  return { keys, of: (id) => keys.indexOf(areaColour(v, id)) + 1 };
}

export const colouredName = (name) => name.replace(/\.(stl|3mf)$/i, "").slice(0, 80) + "-coloured.3mf";

// What the request says about one model's colours, for whoever prints it.
// `file` is the name of the coloured 3MF sent along, if there is one.
export function colourNote(name, v = EMPTY_COLOUR, count = 0, file = null) {
  const used = coloursOf(v, count);
  const lines = [];
  if (used.length > 1) {
    const list = used.map((c, i) => `${i + 1} ${nameOf(c.key)}${v.names?.[c.key] ? ` (${v.names[c.key]})` : ""}`).join(", ");
    lines.push(`Colours for ${name}: ${list}.${file ? ` Those are the filament numbers in ${file}.` : ""}`);
  } else if (used[0].key) {
    lines.push(`Colour for ${name}: ${nameOf(used[0].key)}.`);
  }
  if (v.mode === "claude" && v.ask?.trim()) lines.push(`How ${name} should look: "${v.ask.trim()}"`);
  return lines.join("\n");
}
