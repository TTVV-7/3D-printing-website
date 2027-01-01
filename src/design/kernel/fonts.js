// The typefaces the kernel sets lettering in, each read and parsed the first
// time a design uses it and kept. The worker reads them from /fonts/faces;
// Node tests from public/fonts/faces. opentype.js parses them, loaded only
// once some lettering needs it.

import { DEFAULT_FACE, FACES } from "../text/faces.js";

// `read(key)` resolves to a face's file as an ArrayBuffer.
export function createFonts(read) {
  const parsed = new Map();
  const failed = new Map();
  const pending = new Map();
  let parse = null;

  async function parser() {
    if (!parse) {
      const mod = await import("opentype.js");
      parse = mod.parse ?? mod.default?.parse;
    }
    return parse;
  }

  function load(key) {
    if (parsed.has(key)) return Promise.resolve(parsed.get(key));
    if (!pending.has(key)) {
      pending.set(key, (async () => {
        try {
          const [p, bytes] = await Promise.all([parser(), read(key)]);
          const font = p(bytes);
          parsed.set(key, font);
          failed.delete(key);
          return font;
        } catch (err) {
          failed.set(key, String(err?.message ?? err));
          return null;
        } finally {
          pending.delete(key);
        }
      })());
    }
    return pending.get(key);
  }

  const known = (key) => (FACES[key] ? key : DEFAULT_FACE);

  return {
    // Loads the faces given (keys), any that aren't known as the sans.
    load: (keys) => Promise.all([...new Set(keys.map(known))].map(load)),
    // A parsed face, or null if it isn't loaded (or wouldn't load).
    get: (key) => parsed.get(known(key)) ?? null,
    // Why a face didn't load, if it didn't.
    failed: (key) => failed.get(known(key)) ?? null,
  };
}
