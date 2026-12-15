// The panel on the left: the parts (bodies) with their colours, and the
// history, every step in order. A click selects; steps after a sketch being
// edited show faded, as they're rolled back while it's open.

import { useMemo } from "react";
import { clsx } from "clsx";
import { AlertTriangle, Eye, EyeOff, History, Layers } from "lucide-react";
import { liveBodies } from "../state/editor.js";
import { featureIcon } from "./icons.js";
import { useEditor, useEditorState } from "./context.js";

function Tabs() {
  const editor = useEditor();
  const panel = useEditorState((s) => s.panel);
  const tabs = [["parts", "Parts", Layers], ["history", "History", History]];
  return (
    <div className="flex gap-1 border-b border-ink/10 p-1.5" role="tablist">
      {tabs.map(([key, label, Icon]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={panel === key}
          onClick={() => editor.set({ panel: key })}
          className={clsx("flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-medium transition", panel === key ? "bg-ink text-white" : "text-ink/60 hover:bg-ink/[0.05] hover:text-ink")}
        >
          <Icon size={14} /> {label}
        </button>
      ))}
    </div>
  );
}

export function PartsList({ onPick }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const built = useEditorState((s) => s.built);
  const hidden = useEditorState((s) => s.hidden);
  const selection = useEditorState((s) => s.selection);
  const bodies = useMemo(() => liveBodies(built), [built]);
  const selected = new Set(selection?.kind === "body" ? [selection.id] : selection?.kind === "bodies" ? selection.ids : []);
  if (!bodies.length) return <p className="px-4 py-6 text-center text-sm text-ink/45">No parts yet. Sketch a shape and pull it up, or add a preset.</p>;
  return (
    <ul className="space-y-0.5 p-1.5">
      {bodies.map((b) => {
        const info = doc.bodies[b.id];
        const colour = editor.filament(info?.colour);
        return (
          <li key={b.id}>
            <div className={clsx("group flex items-center gap-2 rounded-lg px-2 py-1.5 transition", selected.has(b.id) ? "bg-flame/10 ring-1 ring-flame/40" : "hover:bg-ink/[0.04]")}>
              <button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={(e) => { editor.pickBody(b.id, null, { add: e.shiftKey || e.metaKey || e.ctrlKey }); onPick?.(); }}>
                <span className="h-4 w-4 flex-shrink-0 rounded-full border border-ink/20" style={{ background: colour?.hex }} />
                <span className={clsx("min-w-0 flex-1 truncate text-sm", hidden[b.id] && "text-ink/40")}>{info?.name ?? b.id}</span>
                <span className="font-mono text-[10px] text-ink/40">{colour?.name}</span>
              </button>
              <button type="button" className="rounded p-1 text-ink/40 hover:bg-ink/[0.06] hover:text-ink" title={hidden[b.id] ? "Show" : "Hide"} aria-label={hidden[b.id] ? `Show ${info?.name}` : `Hide ${info?.name}`} onClick={() => editor.toggleHidden(b.id)}>
                {hidden[b.id] ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function HistoryList({ onPick }) {
  const editor = useEditor();
  const doc = useEditorState((s) => s.doc);
  const built = useEditorState((s) => s.built);
  const selection = useEditorState((s) => s.selection);
  const upTo = useEditorState((s) => s.upTo);
  const sketch = useEditorState((s) => s.sketch);
  const extrude = useEditorState((s) => s.extrude);
  const issues = useMemo(() => {
    const m = new Map();
    for (const i of built?.issues ?? []) if (!m.has(i.feature) || i.level === "error") m.set(i.feature, i);
    return m;
  }, [built]);
  if (!doc.features.length) return <p className="px-4 py-6 text-center text-sm text-ink/45">Each step you take shows here. Click one to change it later.</p>;
  const current = selection?.kind === "feature" ? selection.id : extrude?.id ?? sketch?.id ?? null;
  return (
    <ol className="space-y-0.5 p-1.5">
      {doc.features.map((f, i) => {
        const Icon = featureIcon(f);
        const issue = issues.get(f.id);
        const rolledBack = upTo !== null && i >= upTo && f.id !== sketch?.id;
        return (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => {
                if (f.type === "sketch" && !sketch && selection?.kind === "feature" && selection.id === f.id) editor.editSketch(f.id);
                else editor.select({ kind: "feature", id: f.id });
                onPick?.();
              }}
              onDoubleClick={() => f.type === "sketch" && editor.editSketch(f.id)}
              className={clsx("flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition", current === f.id ? "bg-flame/10 ring-1 ring-flame/40" : "hover:bg-ink/[0.04]", rolledBack && "opacity-40")}
            >
              <span className="w-4 text-right font-mono text-[10px] text-ink/35">{i + 1}</span>
              <Icon size={15} className="flex-shrink-0 text-ink/55" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              {issue && <AlertTriangle size={14} className={issue.level === "error" ? "text-red-600" : "text-amber-600"} aria-label={issue.message} />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function SidePanel() {
  const panel = useEditorState((s) => s.panel);
  return (
    <aside className="flex h-full w-60 flex-shrink-0 flex-col border-r border-ink/10 bg-white/70 backdrop-blur" aria-label="Parts and history">
      <Tabs />
      <div className="min-h-0 flex-1 overflow-y-auto">{panel === "history" ? <HistoryList /> : <PartsList />}</div>
    </aside>
  );
}
