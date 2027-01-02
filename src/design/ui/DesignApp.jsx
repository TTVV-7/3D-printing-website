// The /design editor's layout. On a wide screen: the top bar, parts and
// history on the left, the 3D view with its tool rail, and the inspector on
// the right. On a phone: the view fills the screen, the tools run along the
// bottom and the inspector comes up as a sheet.

import { useEffect, useMemo, useRef } from "react";
import { clsx } from "clsx";
import { History, Layers, X } from "lucide-react";
import { Viewport } from "../viewport/Viewport.js";
import { EditorContext, useEditor, useEditorState, useViewportRef } from "./context.js";
import { TopBar } from "./TopBar.jsx";
import { HistoryList, PartsList, SidePanel } from "./SidePanel.jsx";
import { Inspector, useInspectorTopic } from "./Inspector.jsx";
import { MainTools, SketchTools } from "./Tools.jsx";
import { PresetLibrary } from "./PresetLibrary.jsx";
import { StartCard } from "./StartCard.jsx";
import { QuoteDrawer } from "./QuoteDrawer.jsx";
import { PostDialog } from "./PostDialog.jsx";
import { DimensionInput } from "./DimensionInput.jsx";
import { KernelProblem, PhoneHint, StatusBar, Toast } from "./Status.jsx";
import { useShortcuts } from "./shortcuts.js";

function ViewportView() {
  const editor = useEditor();
  const ref = useViewportRef();
  const box = useRef(null);
  useEffect(() => {
    const view = new Viewport(box.current, editor);
    ref.current = view;
    editor.thumbnail = (px) => view.thumbnail(px);
    if (window.__dz) window.__dz.viewport = view;
    return () => {
      view.dispose();
      if (ref.current === view) ref.current = null;
      editor.thumbnail = null;
    };
  }, [editor, ref]);
  return <div ref={box} className="absolute inset-0" />;
}

// Parts and history where there's no room for the side panel: a sheet.
function PartsSheet() {
  const editor = useEditor();
  const sheet = useEditorState((s) => s.sheet);
  const panel = useEditorState((s) => s.panel);
  if (sheet !== "parts") return null;
  const close = () => editor.set({ sheet: null });
  const tabs = [["parts", "Parts", Layers], ["history", "History", History]];
  return (
    <section aria-label="Parts and history" className="absolute inset-x-0 bottom-0 z-30 flex max-h-[62%] flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl ring-1 ring-ink/10 md:inset-x-auto md:bottom-11 md:left-3 md:w-72 md:rounded-2xl lg:hidden">
      <div className="flex items-center gap-1 border-b border-ink/10 p-1.5">
        {tabs.map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => editor.set({ panel: key })}
            className={clsx("flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-medium transition", panel === key ? "bg-ink text-white" : "text-ink/60 hover:bg-ink/[0.05]")}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
        <button type="button" onClick={close} className="ml-1 rounded-lg p-1.5 text-ink/45 hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{panel === "history" ? <HistoryList onPick={close} /> : <PartsList onPick={close} />}</div>
    </section>
  );
}

function PartsButton() {
  const editor = useEditor();
  const sheet = useEditorState((s) => s.sheet);
  return (
    <button
      type="button"
      onClick={() => editor.set({ sheet: sheet === "parts" ? null : "parts" })}
      className="absolute bottom-11 left-3 z-10 hidden items-center gap-1.5 rounded-xl border border-ink/10 bg-white/90 px-3 py-2 text-sm font-medium shadow-sm backdrop-blur hover:bg-white md:flex lg:hidden"
    >
      <Layers size={15} /> Parts and history
    </button>
  );
}

// The inspector as a sheet over the view, on a phone. The view is told how
// much of it the sheet covers, so a fit frames the parts above it.
function InspectorSheet() {
  const editor = useEditor();
  const viewport = useViewportRef();
  const topic = useInspectorTopic();
  const sheet = useEditorState((s) => s.sheet);
  const library = useEditorState((s) => s.library);
  const picking = useEditorState((s) => s.selection?.kind === "entities");
  const box = useRef(null);
  // While drawing, the sheet only comes up for a curve picked to change.
  const shown = Boolean(topic) && !sheet && !library && !(topic === "sketch" && !picking);
  useEffect(() => {
    const el = box.current;
    if (!shown || !el) return;
    const report = () => viewport.current?.setInset(el.offsetHeight);
    const watch = new ResizeObserver(report);
    watch.observe(el);
    report();
    return () => {
      watch.disconnect();
      viewport.current?.setInset(0);
    };
  }, [shown, viewport]);
  if (!shown) return null;
  const close = () => {
    const s = editor.get();
    if (s.extrude) editor.finishExtrude();
    else if (s.sketch) editor.select(null);
    else editor.escape();
  };
  return (
    // It scrolls inside, not as a whole: a tall sheet that scrolled itself left
    // the view above it blank in Chrome.
    <section ref={box} aria-label="Details" className="absolute inset-x-0 bottom-0 z-20 flex max-h-[50%] flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-10px_30px_rgba(12,26,46,0.14)] ring-1 ring-ink/10 md:hidden">
      <div className="relative flex flex-shrink-0 items-center justify-center pt-1.5">
        <span className="h-1 w-10 rounded-full bg-ink/15" />
        <button type="button" onClick={close} className="absolute right-2 top-1 z-10 rounded-lg p-1.5 text-ink/45 hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Inspector />
      </div>
    </section>
  );
}

function PhoneBar() {
  const editor = useEditor();
  const sketching = useEditorState((s) => Boolean(s.sketch));
  const sheet = useEditorState((s) => s.sheet);
  return (
    <nav aria-label="Tools" className="relative z-30 flex flex-shrink-0 items-stretch border-t border-ink/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="min-w-0 flex-1">{sketching ? <SketchTools layout="scroll" /> : <MainTools layout="bar" />}</div>
      {!sketching && (
        <button
          type="button"
          onClick={() => editor.set({ sheet: sheet === "parts" ? null : "parts" })}
          aria-pressed={sheet === "parts"}
          className={clsx("flex w-14 flex-shrink-0 flex-col items-center justify-center border-l border-ink/10 text-ink/75", sheet === "parts" && "bg-ink text-white")}
        >
          <Layers size={20} strokeWidth={1.9} />
          <span className="mt-0.5 text-[10px] font-medium leading-none">Parts</span>
        </button>
      )}
    </nav>
  );
}

function Shell() {
  const editor = useEditor();
  const viewport = useViewportRef();
  const sketching = useEditorState((s) => Boolean(s.sketch));
  useShortcuts(editor, viewport);
  useEffect(() => {
    if (editor.get().restored) editor.toast("Your last design is back. File > New design starts another.");
  }, [editor]);
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper text-ink">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:flex">
          <SidePanel />
        </div>
        <main
          className="dz-stage relative min-w-0 flex-1 overflow-hidden"
          onDragOver={(e) => {
            if ([...(e.dataTransfer?.items ?? [])].some((i) => i.kind === "file")) e.preventDefault();
          }}
          onDrop={(e) => {
            const file = e.dataTransfer?.files?.[0];
            if (!file) return;
            e.preventDefault();
            if (/\.(json)$/i.test(file.name)) editor.openFile(file);
            else editor.importModel(file);
          }}
        >
          <ViewportView />
          <div className="absolute left-3 top-3 z-10 hidden md:block">
            <MainTools layout="rail" />
          </div>
          {sketching && (
            <div className="absolute bottom-11 left-1/2 z-10 hidden -translate-x-1/2 md:block">
              <SketchTools layout="bar" />
            </div>
          )}
          <StartCard />
          <DimensionInput />
          <PresetLibrary />
          <PartsButton />
          <PartsSheet />
          <InspectorSheet />
          <PhoneHint />
          <StatusBar />
          <KernelProblem />
        </main>
        <aside aria-label="Inspector" className="hidden w-72 flex-shrink-0 overflow-y-auto border-l border-ink/10 bg-white md:block lg:w-80">
          <Inspector />
        </aside>
      </div>
      <PhoneBar />
      <QuoteDrawer />
      <PostDialog />
      <Toast />
    </div>
  );
}

export function DesignApp({ editor }) {
  const viewport = useRef(null);
  const value = useMemo(() => ({ editor, viewport }), [editor]);
  return (
    <EditorContext.Provider value={value}>
      <Shell />
    </EditorContext.Provider>
  );
}
