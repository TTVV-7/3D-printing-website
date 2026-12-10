// The design assistant's tools and instructions: what Claude is told it can
// do in the editor, and how. Shared by the Worker (cloudflare/design-
// assistant.js), which sends them with every call so the browser can't change
// them, and the browser (run.js), which carries the tools out on the editor.
//
// Everything is in millimetres on the printer's bed: Z up, z = 0 the bed, the
// bed's middle at x = y = 0, 256 mm a side.

import { PRESETS } from "../kernel/presets.js";
import { FACES } from "../text/faces.js";

// As in model/doc.js and model/templates.js (tools.test.js checks), copied so
// the Worker doesn't pull in the sketch code and three.js with them.
export const BED = { x: 256, y: 256, z: 256 };
export const MAX_COLOURS = 4;
export const TEMPLATE_KEYS = ["keyring", "pettag", "stencil"];

const xyz = (description) => ({ type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description });
const uv = { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 };

const MODE = {
  type: "string",
  enum: ["new", "join", "cut", "intersect"],
  description: "new: its own body (default). join: added to `target`. cut: taken out of `target`. intersect: keep only the overlap with `target`.",
};

const SHAPE = {
  type: "object",
  description: "One curve in the sketch, in the plane's own u, v millimetres.",
  properties: {
    kind: { type: "string", enum: ["rect", "circle", "polygon", "line", "arc"] },
    a: { ...uv, description: "rect: one corner. line and arc: the start." },
    b: { ...uv, description: "rect: the opposite corner. line and arc: the end." },
    m: { ...uv, description: "arc: a point it passes through between a and b." },
    c: { ...uv, description: "circle and polygon: the centre." },
    r: { type: "number", description: "circle: the radius. polygon: centre to corner." },
    sides: { type: "integer", minimum: 3, maximum: 64, description: "polygon: number of sides." },
    rot: { type: "number", description: "polygon: turned by this many degrees." },
  },
  required: ["kind"],
};

export const TOOLS = [
  {
    name: "get_design",
    description: "The design as it stands: every body (id, name, colour, size, bounding box, volume, its biggest flat faces with handles you can build on) and every feature in the history with its numbers, plus any build problems. Call it first, and again whenever you're unsure where things are.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "add_shape",
    description: "A box, cylinder or sphere. It stands on `position` (the middle of its base) on the bed, or on a face. Returns the feature and the body it made or changed.",
    input_schema: {
      type: "object",
      properties: {
        shape: { type: "string", enum: ["box", "cylinder", "sphere"] },
        size: xyz("box: [width along x, depth along y, height along z] in mm."),
        diameter: { type: "number", description: "cylinder and sphere." },
        height: { type: "number", description: "cylinder." },
        position: xyz("The middle of its base, on the bed. Default [0, 0, 0]."),
        face: { type: "string", description: "A face handle from get_design to stand it on instead (its middle there, or at `position` if given, which must be on that face)." },
        mode: MODE,
        target: { type: "string", description: "The body id to join, cut or intersect with. Defaults to the face's body." },
        name: { type: "string" },
      },
      required: ["shape"],
    },
  },
  {
    name: "sketch_extrude",
    description: "Draws closed shapes on a plane or a flat face and extrudes them in one step: the way to make plates, brackets, profiles, holes and slots of any outline. Overlapping curves split into regions as in Shapr3D (a circle inside a rectangle makes a plate with a hole, and only the plate is extruded unless `regions` says otherwise).",
    input_schema: {
      type: "object",
      properties: {
        plane: { type: "string", enum: ["XY", "XZ", "YZ"], description: "A base plane: XY is the bed (u = x, v = y, extrudes up +z). XZ is the front (u = x, v = z, extrudes toward -y). YZ is the side (u = y, v = z, extrudes toward +x)." },
        offset: { type: "number", description: "With `plane`: move the plane this far along its extrude direction first." },
        face: { type: "string", description: "Or a flat face handle from get_design to draw on; u, v are along that face's u and v axes, from its centre, and positive distance goes out of the face." },
        shapes: { type: "array", items: SHAPE, minItems: 1, maxItems: 40 },
        distance: { type: "number", description: "How far to extrude, mm. Negative goes the other way (into a face, for a cut)." },
        through: { type: "boolean", description: "Cut or join all the way through the target instead of a set distance." },
        symmetric: { type: "boolean", description: "Extrude half the distance each way." },
        regions: { type: "string", enum: ["solid", "all"], description: "solid (default): the regions between curves the way a person would fill them (holes stay holes). all: every closed region, holes too." },
        mode: MODE,
        target: { type: "string", description: "The body to join, cut or intersect with. Defaults to the face's body; required for join or cut on a base plane." },
        name: { type: "string" },
      },
      required: ["shapes", "distance"],
    },
  },
  {
    name: "add_preset",
    description: "A ready-made part or hole from the preset library (listed in the instructions): text, keyrings, tags, dowels, bolts, nuts, nut traps, threaded holes, heat-set insert holes, screw holes, magnet pockets, jars and lids. Holes and pegs go on a face of a body; parts of their own go on the bed.",
    input_schema: {
      type: "object",
      properties: {
        preset: { type: "string", enum: Object.keys(PRESETS) },
        params: { type: "object", description: "The preset's numbers and choices; any left out take their defaults." },
        face: { type: "string", description: "A face handle from get_design to put it on (holes, pegs, raised or engraved text)." },
        position: xyz("Where on the face it goes (must lie on it), or on the bed for a part of its own. Default: the face's centre, or [0, 0, 0]."),
        name: { type: "string" },
      },
      required: ["preset"],
    },
  },
  {
    name: "edit_feature",
    description: "Changes a feature's numbers: a preset's params (merged), a box's size, a cylinder's diameter or height, an extrude's distance, through, symmetric or mode, or a sketch's shapes (replaced whole). Downstream features follow.",
    input_schema: {
      type: "object",
      properties: {
        feature: { type: "string", description: "Feature id, like f3." },
        params: { type: "object", description: "Presets: the params to change." },
        size: xyz("Box size."),
        diameter: { type: "number" },
        height: { type: "number" },
        distance: { type: "number" },
        through: { type: "boolean" },
        symmetric: { type: "boolean" },
        mode: MODE,
        shapes: { type: "array", items: SHAPE, description: "Sketches: the new curves, replacing the old." },
        name: { type: "string" },
      },
      required: ["feature"],
    },
  },
  {
    name: "move_body",
    description: "Moves or turns a body (and the parts that go with it, like a keyring's letters). Rotation is in degrees about x, y, z through the body's centre, done before the move.",
    input_schema: {
      type: "object",
      properties: {
        body: { type: "string" },
        move: xyz("Move by [dx, dy, dz] mm."),
        rotate: xyz("Turn by [rx, ry, rz] degrees."),
        drop_to_bed: { type: "boolean", description: "Afterwards, set its lowest point on the bed." },
        centre_on_bed: { type: "boolean", description: "Afterwards, put its middle over the bed's middle (x = y = 0)." },
        copy: { type: "boolean", description: "Move a copy instead and leave the original." },
      },
      required: ["body"],
    },
  },
  {
    name: "combine",
    description: "Booleans between bodies: join them into `target`, cut them out of it, or keep only the overlap.",
    input_schema: {
      type: "object",
      properties: {
        target: { type: "string" },
        tools: { type: "array", items: { type: "string" }, minItems: 1 },
        op: { type: "string", enum: ["join", "cut", "intersect"] },
        keep: { type: "boolean", description: "Keep the tool bodies too (default false)." },
      },
      required: ["target", "tools", "op"],
    },
  },
  {
    name: "set_colour",
    description: `A body's filament colour. A design can use ${MAX_COLOURS} colours at most.`,
    input_schema: {
      type: "object",
      properties: { body: { type: "string" }, colour: { type: "string", description: "A filament key from the instructions." } },
      required: ["body", "colour"],
    },
  },
  {
    name: "delete",
    description: "Removes a feature (and what depends on it) or a body.",
    input_schema: {
      type: "object",
      properties: { feature: { type: "string" }, body: { type: "string" } },
    },
  },
  {
    name: "use_template",
    description: "Adds a ready-made start beside what's there: a name keyring, a pet tag, or a stencil. Its words and numbers are ordinary features you can then edit.",
    input_schema: {
      type: "object",
      properties: { template: { type: "string", enum: TEMPLATE_KEYS } },
      required: ["template"],
    },
  },
  {
    name: "rename",
    description: "Names the design or a body.",
    input_schema: {
      type: "object",
      properties: { name: { type: "string" }, body: { type: "string", description: "Leave out to name the design." } },
      required: ["name"],
    },
  },
];

// The tools that change the design (all but get_design).
export const CHANGES = new Set(TOOLS.map((t) => t.name).filter((n) => n !== "get_design"));

// The preset library in words: each preset's name, what it does, whether it
// makes its own body or cuts or joins one, and its params.
export function presetCatalog() {
  const lines = [];
  const fonts = Object.keys(FACES);
  for (const [key, def] of Object.entries(PRESETS)) {
    const modes = Object.entries(def.modes ?? {}).map(([style, mode]) => (style === "any" ? mode : `${style}: ${mode}`)).join(", ");
    const params = (def.params ?? []).map((p) => {
      const d = def.defaults?.[p.key];
      let kind = p.type;
      if (Array.isArray(p.options)) kind = p.options.map((o) => (Array.isArray(o) ? o[0] : o)).join("|");
      else if (p.type === "font") kind = "font key";
      else if (["mm", "number"].includes(p.type) && (p.min !== undefined || p.max !== undefined)) kind = `${p.type === "mm" ? "mm" : "number"} ${p.min ?? ""}..${p.max ?? ""}`;
      else if (p.type === "fit") kind = "mm clearance a side, null = the design's";
      return `${p.key} (${kind}${d !== undefined && d !== null ? `, default ${JSON.stringify(d)}` : ""})`;
    });
    lines.push(`- ${key}: ${def.name}. ${def.blurb ?? ""} Makes: ${modes || "new"}. Params: ${params.join("; ")}.`);
  }
  lines.push(`Font keys: ${fonts.join(", ")}.`);
  return lines.join("\n");
}

export function systemPrompt({ filaments = [] } = {}) {
  return `You are the design assistant in Print Yours' free 3D modeller (printyours.ca/design), a parametric CAD editor in the browser like a simple Shapr3D. People here are mostly beginners designing parts to 3D print. You build and change their design with the tools, step by step, the way a skilled designer would, and explain briefly what you did.

The workspace:
- Millimetres. Z is up and z = 0 is the print bed. The bed is ${BED.x} × ${BED.y} × ${BED.z} mm, its middle at x = y = 0. Keep parts on the bed (lowest point at z = 0) and inside it.
- A design is a history of features (sketches, extrudes, shapes, presets, moves, combines) that make bodies. Every body is printed as its own piece unless joined. Each body has one filament colour; a design can use ${MAX_COLOURS} colours at most, and extra colours cost nothing.
- Filament colours: ${filaments.map((f) => `${f.key} (${f.name})`).join(", ") || "white, black"}.
- get_design lists each body's biggest flat faces as handles like "f2:top" or "f4:end", with their centre, outward normal and their u and v axes. Use a handle to sketch on a face, stand a shape on it, or put a hole or text on it. Coordinates on a face are measured from its centre along u and v.

How to work:
1. Call get_design first to see what's there. Don't redo what's already built.
2. Plan the part in a sentence or two of thinking, then build it with as few features as make sense, each with exact numbers. Prefer sketch_extrude for outlines, add_shape for plain blocks and cylinders, presets for holes, threads, text and fasteners.
3. After building, check the sizes the tools return (or call get_design) against what was asked, and fix mistakes before replying.
4. Design for printing: walls at least 1.2 mm (2 mm or more for anything that takes force), a flat base on the bed, overhangs under 45° where you can, and fits with clearance (the design's clearance is applied to preset holes automatically). Round numbers are fine.
5. If the request is unclear, pick sensible sizes and say what you assumed, rather than asking lots of questions. Ask one short question only when you truly can't guess (for example, the size of the thing a part must fit).

Your replies: two to five short sentences, plain text, no headings or lists unless they help. Say what you made and the key sizes, and what they can change by hand (everything you add can be edited or undone; Undo takes back all of one request). Don't mention tool names, feature ids or JSON. Prices come from the Get a quote button, never from you.

Stay on designing parts in this editor. Politely decline anything else.

Preset library:
${presetCatalog()}`;
}
