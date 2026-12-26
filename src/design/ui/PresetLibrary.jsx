// The presets: parts and holes that are fiddly to draw, by group. Picking one
// puts it on the face selected, if there is one, or waits for a click on a
// face (or the bed, for a part of its own).

import { clsx } from "clsx";
import { Box, Cylinder, Globe, X } from "lucide-react";
import { PRESETS, PRESET_GROUPS } from "../kernel/presets.js";
import { TEMPLATES } from "../model/templates.js";
import { PRESET_ICONS, TEMPLATE_ICONS } from "./icons.js";
import { useEditor, useEditorState } from "./context.js";

const SHAPES = [
  { shape: "box", name: "Box", blurb: "A block, 20 mm to start.", icon: Box },
  { shape: "cylinder", name: "Cylinder", blurb: "A round post or disc.", icon: Cylinder },
  { shape: "sphere", name: "Sphere", blurb: "A ball.", icon: Globe },
];

function Item({ icon: Icon, name, blurb, tag, onClick }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-flame/[0.07]">
        <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-ink/[0.06] text-ink/70 transition group-hover:bg-flame group-hover:text-white">
          <Icon size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            {name}
            {tag && <span className="rounded-full bg-ink/[0.06] px-1.5 py-px text-[10px] font-medium text-ink/50">{tag}</span>}
          </span>
          <span className="mt-0.5 block text-xs leading-snug text-ink/55">{blurb}</span>
        </span>
      </button>
    </li>
  );
}

// "Cuts into a part" or "A part of its own", from the preset's default style.
function tagOf(key) {
  const def = PRESETS[key];
  if (def.tag) return def.tag;
  const modes = new Set(Object.values(def.modes));
  if (modes.size > 1) return "Part or hole";
  const mode = [...modes][0];
  return mode === "new" ? "Own part" : mode === "cut" ? "Cuts a part" : "Adds to a part";
}

export function PresetLibrary() {
  const editor = useEditor();
  const open = useEditorState((s) => s.library);
  const selection = useEditorState((s) => s.selection);
  const clearance = useEditorState((s) => s.doc.clearance);
  if (!open) return null;
  const onFace = selection?.kind === "body" && selection.face?.planar ? selection : null;

  const pick = (placing) => {
    editor.beginPlace(placing);
    if (onFace) editor.placeAt({ point: onFace.face.centroid, face: onFace.face, body: onFace.id });
  };

  return (
    <>
      <button type="button" aria-label="Close the presets" className="absolute inset-0 z-20 cursor-default bg-ink/10 md:hidden" onClick={() => editor.set({ library: false })} />
      <section
        aria-label="Presets"
        className={clsx(
          "absolute z-30 flex flex-col overflow-hidden bg-white shadow-xl ring-1 ring-ink/10",
          "inset-x-0 bottom-0 max-h-[72%] rounded-t-2xl",
          "md:inset-x-auto md:bottom-auto md:left-[4.6rem] md:top-3 md:max-h-[calc(100%-1.5rem)] md:w-80 md:rounded-2xl",
        )}
      >
        <div className="flex items-start justify-between gap-2 border-b border-ink/10 px-4 py-3">
          <div>
            <h2 className="font-display text-base font-semibold">Presets</h2>
            <p className="mt-0.5 text-xs text-ink/55">
              {onFace ? "It goes on the face you picked." : "Pick one, then click where it goes."} Holes get {clearance} mm clearance a side.
            </p>
          </div>
          <button type="button" onClick={() => editor.set({ library: false })} className="rounded-lg p-1.5 text-ink/45 transition hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <div className="pt-3">
            <h3 className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Start from</h3>
            <ul className="space-y-0.5">
              {Object.entries(TEMPLATES).map(([key, t]) => (
                <Item key={key} icon={TEMPLATE_ICONS[key] ?? Box} name={t.name} blurb={t.blurb} tag="Ready-made" onClick={() => editor.useTemplate(key)} />
              ))}
            </ul>
          </div>
          {PRESET_GROUPS.map((group) => (
            <div key={group} className="pt-3">
              <h3 className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">{group}</h3>
              <ul className="space-y-0.5">
                {Object.entries(PRESETS)
                  .filter(([, def]) => def.group === group)
                  .map(([key, def]) => (
                    <Item key={key} icon={PRESET_ICONS[key] ?? Box} name={def.name} blurb={def.blurb} tag={tagOf(key)} onClick={() => pick({ kind: "preset", preset: key })} />
                  ))}
              </ul>
            </div>
          ))}
          <div className="pt-3">
            <h3 className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Shapes</h3>
            <ul className="space-y-0.5">
              {SHAPES.map((s) => (
                <Item key={s.shape} icon={s.icon} name={s.name} blurb={s.blurb} onClick={() => pick({ kind: "shape", shape: s.shape })} />
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}

