// The design assistant's chat, over the 3D view. A prototype: it shows only
// with /design/?assistant in the address (the Worker also lets only admins
// use it until it's switched on for everyone).

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { Send, Sparkles, Square, X, RotateCcw } from "lucide-react";
import { useEditor } from "./context.js";
import { createAssistant } from "../assistant/session.js";

export const assistantOn = () => typeof location !== "undefined" && /[?&]assistant\b/.test(location.search);

const EXAMPLES = [
  "A wall hook for a 25 mm broom handle, two countersunk M4 screw holes",
  "A box 80 × 60 × 40 mm with 2 mm walls and a lid",
  "A name tag that says Sam in blue with white letters",
];

export function AssistantPanel() {
  const editor = useEditor();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ items: [], busy: false, left: null, error: null, step: null });
  const [text, setText] = useState("");
  const assistant = useMemo(() => createAssistant({ editor, onChange: setView }), [editor]);
  const list = useRef(null);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [view.items.length, view.step]);
  if (!assistantOn()) return null;

  const send = (words) => {
    const t = (words ?? text).trim();
    if (!t || view.busy) return;
    setText("");
    assistant.ask(t);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-sm font-medium text-white shadow-lg hover:bg-ink/90"
      >
        <Sparkles size={15} /> Assistant
      </button>
    );
  }

  return (
    <section aria-label="Design assistant" className="absolute inset-x-2 bottom-2 top-16 z-30 flex flex-col overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-ink/10 md:inset-x-auto md:right-3 md:top-3 md:bottom-11 md:w-96">
      <header className="flex items-center gap-2 border-b border-ink/10 px-3 py-2">
        <Sparkles size={16} className="text-ink/70" />
        <h2 className="flex-1 text-sm font-semibold">Design assistant <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">Preview</span></h2>
        {view.items.length > 0 && !view.busy && (
          <button type="button" onClick={() => assistant.reset()} className="rounded-lg p-1.5 text-ink/45 hover:bg-ink/[0.06] hover:text-ink" aria-label="New chat" title="New chat">
            <RotateCcw size={15} />
          </button>
        )}
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink/45 hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
          <X size={16} />
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-sm">
        {!view.items.length && (
          <div className="space-y-2 text-ink/70">
            <p>Describe the part you want and I'll build it with the editor's own tools. Everything I make shows up in Parts and History, and Undo takes back a whole request.</p>
            {EXAMPLES.map((e) => (
              <button key={e} type="button" onClick={() => send(e)} className="block w-full rounded-xl border border-ink/10 px-3 py-2 text-left hover:bg-ink/[0.04]">
                {e}
              </button>
            ))}
          </div>
        )}
        {view.items.map((item, i) => (
          <p
            key={i}
            className={clsx(
              "whitespace-pre-wrap rounded-xl px-3 py-2",
              item.role === "user" && "ml-8 bg-ink text-white",
              item.role === "assistant" && "mr-4 bg-ink/[0.05]",
              item.role === "note" && "text-center text-xs text-ink/50",
            )}
          >
            {item.text}
          </p>
        ))}
        {view.busy && <p className="animate-pulse px-1 text-xs text-ink/55">{view.step ?? "Working"}…</p>}
        {view.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-red-700">{view.error}</p>}
      </div>

      <form
        className="flex items-end gap-2 border-t border-ink/10 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder="What should we make?"
          className="min-h-[2.5rem] flex-1 resize-none rounded-xl border border-ink/15 px-3 py-2 text-sm outline-none focus:border-ink/40"
        />
        {view.busy ? (
          <button type="button" onClick={() => assistant.stop()} className="rounded-xl bg-ink/10 p-2.5 text-ink hover:bg-ink/15" aria-label="Stop">
            <Square size={16} />
          </button>
        ) : (
          <button type="submit" disabled={!text.trim()} className="rounded-xl bg-ink p-2.5 text-white disabled:opacity-40" aria-label="Send">
            <Send size={16} />
          </button>
        )}
      </form>
      {view.left !== null && (
        <div className="h-1 bg-ink/[0.06]" title="Today's share left">
          <div className="h-full bg-emerald-500" style={{ width: `${Math.round(view.left * 100)}%` }} />
        </div>
      )}
    </section>
  );
}
