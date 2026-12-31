import { useEffect, useRef, useState } from "react";
import { EMPTY_COLOUR, coloursOf, colouredName, filamentsOf, isFree } from "./palette.js";
import { findAreas } from "./regions.js";

// The areas of a model that can take a colour, found once per file and only
// when someone goes to colour it: a big model takes a moment.
const found = new WeakMap(); // geometries -> areas
export const areasOf = (part) => {
  if (!found.has(part.geometries)) found.set(part.geometries, findAreas(part.geometries));
  return found.get(part.geometries);
};
export const triangles = (part) => part.geometries.reduce((n, g) => n + g.attributes.position.count / 3, 0);

// What has to be written for this choice, or null when the customer's own file
// already says it all.
function plan(part, value) {
  if (isFree(value) && value.free.colours.length > 1) return { codes: value.free.cut.map((c) => c.codes), sign: `free${value.free.id}` };
  const areas = value.mode === "one" ? null : areasOf(part);
  const { keys, of } = filamentsOf(value, areas?.count ?? 0);
  if (keys.length > 1) {
    const list = Array.from({ length: areas.count }, (_, id) => of(id));
    return { ids: areas.ids, filament: (id) => list[id], sign: list.join("") };
  }
  // A file with colours of its own, asked for in one: they have to come out.
  return part.coloured && keys[0] ? { sign: "one" } : null;
}

// The files as they'll be sliced and sent: a painted model becomes a coloured
// 3MF, everything else stays the file the customer picked. Returns a function:
// part -> { file, inches, state } where state is "ready", "making" or "failed".
export function useColouredFiles(parts, colours) {
  const [made, setMade] = useState({}); // "<part>|<inches>|<filaments>" -> { file } or { failed }
  const started = useRef(new Set());
  const jobs = new Map();
  for (const part of parts) {
    if (part.status !== "ok") continue;
    const p = plan(part, colours[part.key] ?? EMPTY_COLOUR);
    if (p) jobs.set(part.key, { part, plan: p, id: `${part.key}|${part.inches}|${p.sign}` });
  }
  const wanted = [...jobs.values()].map((j) => j.id).join(" ");

  useEffect(() => {
    for (const { part, plan: p, id } of jobs.values()) {
      if (started.current.has(id)) continue;
      started.current.add(id);
      (async () => {
        try {
          const { paint3mf, MAX_PAINT_TRIANGLES } = await import("./paint3mf.js");
          if (triangles(part) > MAX_PAINT_TRIANGLES) throw new Error("too detailed to colour here");
          const bytes = await paint3mf(part.geometries, { ...p, scale: part.inches ? 25.4 : 1 });
          const file = new File([bytes], colouredName(part.file.name), { type: "model/3mf" });
          setMade((m) => ({ ...m, [id]: { file } }));
        } catch (err) {
          console.warn("coloured file skipped:", err);
          setMade((m) => ({ ...m, [id]: { failed: true } }));
        }
      })();
    }
    // `wanted` names every file there is to make.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);

  return (part) => {
    const own = { file: part.file, inches: part.inches };
    const job = jobs.get(part.key);
    if (!job) return { ...own, state: "ready" };
    const done = made[job.id];
    if (done?.file) return { file: done.file, inches: false, state: "ready", coloured: true };
    return { ...own, state: done ? "failed" : "making" };
  };
}

// The colours picked for a model, or null for the ones already in its file.
export function coloursPicked(part, value = EMPTY_COLOUR) {
  const keys = coloursOf(value, value.mode === "one" ? 0 : areasOf(part).count).map((c) => c.key);
  return part.coloured && keys.length === 1 && !keys[0] ? null : keys;
}

// How many colours a model is asked for in.
export const colourCount = (part, value) => (value && value.mode !== "one" ? coloursOf(value, areasOf(part).count).length : 1);
