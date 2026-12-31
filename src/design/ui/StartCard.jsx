// What an empty design shows: the ways to begin.

import { useState } from "react";
import { Box, FolderOpen, Library, PenLine, X } from "lucide-react";
import { TEMPLATES } from "../model/templates.js";
import { chooseDesignFile } from "./files.js";
import { TEMPLATE_ICONS } from "./icons.js";
import { useEditor, useEditorState } from "./context.js";

function Choice({ icon: Icon, title, text, onClick, primary = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        primary
          ? "group flex items-start gap-3 rounded-xl bg-ink p-3.5 text-left text-white transition hover:bg-ink-700"
          : "group flex items-start gap-3 rounded-xl border border-ink/10 bg-white p-3.5 text-left transition hover:border-flame/60 hover:shadow-sm"
      }
    >
      <span className={primary ? "grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-flame text-white" : "grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-ink/[0.06] text-ink/70 group-hover:text-flame"}>
        <Icon size={18} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className={primary ? "mt-0.5 block text-xs leading-snug text-white/65" : "mt-0.5 block text-xs leading-snug text-ink/55"}>{text}</span>
      </span>
    </button>
  );
}

export function StartCard() {
  const editor = useEditor();
  const empty = useEditorState((s) => s.doc.features.length === 0);
  const idle = useEditorState((s) => !s.sketch && !s.placing && !s.library && !s.quote && s.tool === "select");
  const [closed, setClosed] = useState(false);
  if (!empty || !idle || closed) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
      <div className="pointer-events-auto relative w-full max-w-md rounded-2xl bg-white/95 p-5 shadow-xl ring-1 ring-ink/10 backdrop-blur sm:p-6">
        <button type="button" onClick={() => setClosed(true)} className="absolute right-3 top-3 rounded-lg p-1.5 text-ink/40 transition hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
          <X size={16} />
        </button>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-flame">Free parametric CAD · no account</p>
        <h1 className="mt-1.5 text-xl font-bold sm:text-2xl">Design a part, then print it</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink/60">
          Sketch with constraints and exact sizes, pull it into a solid, and change any step later: the part rebuilds. Export STL or 3MF for your own printer, or have it printed in Vancouver and shipped anywhere in Canada.
        </p>
        <div className="mt-4 grid gap-2">
          <Choice primary icon={PenLine} title="Sketch on the bed" text="Rectangles, circles, lines and arcs with exact sizes." onClick={() => editor.startSketchOn({ base: "XY" })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice icon={Library} title="Browse presets" text="Threads, holes, jars, Gridfinity bins." onClick={() => editor.set({ library: true })} />
            <Choice
              icon={Box}
              title="Start with a box"
              text="20 mm, then change its size."
              onClick={() => {
                editor.beginPlace({ kind: "shape", shape: "box" });
                editor.placeAt({ point: [0, 0, 0], face: null, body: null });
              }}
            />
          </div>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40">Or start from</p>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(TEMPLATES).map(([key, t]) => {
              const Icon = TEMPLATE_ICONS[key] ?? Box;
              return (
                <button
                  key={key}
                  type="button"
                  title={t.blurb}
                  onClick={() => editor.useTemplate(key, { fresh: true })}
                  className="group flex flex-col items-center gap-1.5 rounded-xl border border-ink/10 bg-white px-2 py-2.5 text-center text-xs font-semibold text-ink transition hover:border-flame/60 hover:shadow-sm"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink/[0.06] text-ink/70 group-hover:text-flame"><Icon size={17} /></span>
                  {t.name}
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => chooseDesignFile(editor)} className="mt-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-ink/60 transition hover:bg-ink/[0.04] hover:text-ink">
            <FolderOpen size={15} /> Open a design file
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-ink/45">Your design stays in this browser as you work. It can print in up to four colours.</p>
      </div>
    </div>
  );
}
