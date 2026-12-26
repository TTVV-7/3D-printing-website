import { personalise as cfg } from "../../site.config.js";

export const FILAMENTS = cfg.filaments;
export const MAX_COLOURS = cfg.maxColours;
export const hexOf = (key) => [...cfg.filaments, cfg.other].find((f) => f.key === key)?.hex ?? "#b9bec6";
export const nameOf = (key) => [...cfg.filaments, cfg.other].find((f) => f.key === key)?.name ?? "Any colour";

// `value` is one model's choice: { mode, base, areas: {[id]: colour key}, ask }.
export const EMPTY_COLOUR = { mode: "one", base: "", areas: {}, ask: "" };
export const areaColour = (v, id) => (v.mode === "one" ? v.base : v.areas[id] ?? v.base);

// The colours a model uses, most-used first: [{ key, areas }].
export function coloursOf(v, count) {
  const n = new Map();
  for (let i = 0; i < count; i++) {
    const k = areaColour(v, i);
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n].map(([key, areas]) => ({ key, areas })).sort((a, b) => b.areas - a.areas);
}
