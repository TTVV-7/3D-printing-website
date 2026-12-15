// Exact sizes while drawing: after the first click a small box by the
// pointer takes the length (and angle), the width and height, or the
// diameter. Typing a number starts it; Tab goes to the next field, Enter
// puts the curve down, Esc lets the pointer decide again.

import { useRef } from "react";
import { clsx } from "clsx";
import { clickDraft, constrained, draftEntity, newDraft, typedFields } from "../viewport/drawing.js";
import { SKETCH_TOOLS } from "../state/editor.js";
import { useEditor, useEditorState } from "./context.js";

const round = (v) => `${Math.round(v * 10) / 10}`;

// What the rubber band measures now, for the fields' placeholders.
function measured(draft, sides) {
  const e = draftEntity(draft, constrained(draft), { sides });
  if (!e) return {};
  switch (e.kind) {
    case "line":
      return { a: round(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])), b: round(((Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) * 180) / Math.PI + 360) % 360) };
    case "rect":
      return { a: round(Math.abs(e.b[0] - e.a[0])), b: round(Math.abs(e.b[1] - e.a[1])) };
    case "circle":
      return { a: round(e.r * 2) };
    case "polygon":
      return { a: round(2 * e.r * Math.cos(Math.PI / e.sides)) };
    default:
      return {};
  }
}

// Puts the curve down at the typed sizes (toward the pointer). True if it did.
export function commitDraft(editor) {
  const s = editor.get();
  const d = s.draft;
  if (!s.sketch || !d?.points.length) return false;
  const last = d.points[d.points.length - 1];
  const cursor = d.cursor ?? [last[0] + 10, last[1] + 10];
  const { draft, entity } = clickDraft({ ...d, sides: s.polygonSides }, cursor, { sides: s.polygonSides });
  if (!entity) {
    editor.toast("That size is zero: type a size above it.");
    return false;
  }
  editor.addEntity(entity);
  editor.set({ draft: draft ?? { ...newDraft(d.kind), cursor } });
  return true;
}

// A digit typed while drawing: into the first size field.
export function startTyping(editor, key) {
  const s = editor.get();
  const d = s.draft;
  if (!s.sketch || !SKETCH_TOOLS.includes(s.tool) || !d?.points.length || !typedFields(d.kind).length) return false;
  const input = document.getElementById("dz-dim-a");
  if (!input) return false;
  editor.set({ draft: { ...d, typed: { ...d.typed, a: key } } });
  input.focus();
  return true;
}

export function DimensionInput() {
  const editor = useEditor();
  const draft = useEditorState((s) => s.draft);
  const drawing = useEditorState((s) => Boolean(s.sketch) && SKETCH_TOOLS.includes(s.tool));
  const sides = useEditorState((s) => s.polygonSides);
  const box = useRef(null);
  const fields = draft ? typedFields(draft.kind) : [];
  if (!drawing || !draft?.points.length || !fields.length || !draft.screen) return null;
  const now = measured({ ...draft, sides }, sides);
  const parent = box.current?.parentElement;
  const left = Math.max(8, Math.min(draft.screen[0] + 18, (parent?.clientWidth ?? 9999) - 190));
  const top = Math.max(8, Math.min(draft.screen[1] + 20, (parent?.clientHeight ?? 9999) - 90));
  const setTyped = (key, value) => {
    const d = editor.get().draft;
    if (d) editor.set({ draft: { ...d, typed: { ...d.typed, [key]: value } } });
  };
  return (
    <div ref={box} className="pointer-events-auto absolute z-20 flex gap-1.5 rounded-xl bg-ink/90 p-1.5 shadow-lg backdrop-blur" style={{ left, top }}>
      {fields.map((f, i) => {
        const value = draft.typed?.[f.key] ?? "";
        return (
          <label key={f.key} className="block">
            <span className="block px-1 pb-0.5 text-[10px] font-medium text-white/60">{f.label}</span>
            <span className={clsx("flex items-center rounded-lg bg-white px-2", value && "ring-2 ring-flame")}>
              <input
                id={`dz-dim-${f.key}`}
                className="w-14 bg-transparent py-1 font-mono text-sm text-ink outline-none placeholder:text-ink/40"
                inputMode="decimal"
                autoComplete="off"
                value={value}
                placeholder={now[f.key] ?? ""}
                onChange={(e) => setTyped(f.key, e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const d = editor.get().draft;
                    const typed = Object.values(d?.typed ?? {}).some((v) => String(v).trim() !== "");
                    if (typed) commitDraft(editor);
                    else if (d?.kind === "line") {
                      editor.set({ draft: newDraft("line") });
                      e.currentTarget.blur();
                    }
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    const d = editor.get().draft;
                    if (d) editor.set({ draft: { ...d, typed: {} } });
                    e.currentTarget.blur();
                  } else if (e.key === "Tab" && fields.length > 1) {
                    e.preventDefault();
                    document.getElementById(`dz-dim-${fields[(i + (e.shiftKey ? fields.length - 1 : 1)) % fields.length].key}`)?.focus();
                  }
                }}
              />
              <span className="font-mono text-[10px] text-ink/40">{f.unit}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
