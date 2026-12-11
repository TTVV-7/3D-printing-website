// The bar along the top: home, the design's name, undo and redo, the file
// menu (new, open, save, STL and 3MF) and "Get a quote".

import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { ChevronDown, Download, FilePlus2, FileUp, FolderOpen, Globe2, Loader2, Redo2, Save, Send, Undo2 } from "lucide-react";
import { Logo } from "../../components/Logo.jsx";
import { chooseDesignFile, chooseImportFile } from "./files.js";
import { useEditor, useEditorState } from "./context.js";
import { usePrice } from "./Status.jsx";
import { priceText } from "../state/price.js";
import { GALLERY } from "../state/gallery.js";

function NameField() {
  const editor = useEditor();
  const name = useEditorState((s) => s.doc.name);
  const [text, setText] = useState(name);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(name);
  }, [name]);
  return (
    <input
      aria-label="Design name"
      className="w-full min-w-0 truncate rounded-md bg-transparent px-1.5 py-0.5 font-display text-[15px] font-semibold text-white outline-none transition hover:bg-white/10 focus:bg-white focus:text-ink sm:text-base"
      value={text}
      maxLength={80}
      onFocus={(e) => {
        focused.current = true;
        e.target.select();
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        focused.current = false;
        if (text.trim() && text.trim() !== name) editor.rename(text.trim());
        else setText(name);
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setText(name);
          setTimeout(() => e.target.blur());
        }
      }}
    />
  );
}

function IconButton({ label, keys, onClick, disabled, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={keys ? `${label} (${keys})` : label}
      aria-label={label}
      className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function MenuItem({ icon: Icon, children, hint, onClick }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="flex w-full items-center gap-3 px-3.5 py-2 text-left text-sm text-ink transition hover:bg-ink/[0.05]">
      <Icon size={16} className="flex-shrink-0 text-ink/55" />
      <span className="flex-1">{children}</span>
      {hint && <span className="font-mono text-[10px] text-ink/40">{hint}</span>}
    </button>
  );
}

function FileMenu() {
  const editor = useEditor();
  const [open, setOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);
  const run = (fn) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setConfirmNew(false);
        }}
        className={clsx("flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-medium transition", open ? "bg-white text-ink" : "text-white/85 hover:bg-white/10 hover:text-white")}
      >
        File <ChevronDown size={15} className={clsx("transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl bg-white py-1.5 text-ink shadow-xl ring-1 ring-ink/10">
          {confirmNew ? (
            <div className="space-y-3 px-3.5 py-2.5">
              <p className="text-sm">Start a new design? The one open now will be gone, so save it first if you want to keep it.</p>
              <div className="flex gap-2">
                <button type="button" className="h-8 rounded-lg bg-flame px-3 text-sm font-medium text-white hover:bg-flame-600" onClick={run(() => editor.newDesign())}>Start new</button>
                <button type="button" className="h-8 rounded-lg border border-ink/15 px-3 text-sm font-medium hover:bg-ink/[0.04]" onClick={() => setConfirmNew(false)}>Keep this one</button>
              </div>
            </div>
          ) : (
            <>
              <MenuItem icon={FilePlus2} onClick={() => setConfirmNew(true)}>New design</MenuItem>
              <MenuItem icon={FolderOpen} onClick={run(() => chooseDesignFile(editor))}>Open a design…</MenuItem>
              <MenuItem icon={Save} hint="Ctrl S" onClick={run(() => editor.exportAs("json"))}>Save the design file</MenuItem>
              <MenuItem icon={FileUp} onClick={run(() => chooseImportFile(editor))}>Import STL, 3MF or STEP…</MenuItem>
              <div className="my-1.5 h-px bg-ink/10" />
              <MenuItem icon={Download} onClick={run(() => editor.exportAs("3mf"))}>Download 3MF (with colours)</MenuItem>
              <MenuItem icon={Download} onClick={run(() => editor.exportAs("stl"))}>Download STL</MenuItem>
              {GALLERY && (
                <>
                  <div className="my-1.5 h-px bg-ink/10" />
                  <MenuItem icon={Globe2} onClick={run(() => editor.set({ posting: true }))}>Post to the gallery…</MenuItem>
                </>
              )}
              <p className="px-3.5 pb-1 pt-2 text-[11px] leading-snug text-ink/45">Your design stays in this browser as you work, private unless you post it. The design file opens here again, to change it later.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const editor = useEditor();
  const canUndo = useEditorState((s) => s.past.length > 0 || Boolean(s.draft?.points.length));
  const canRedo = useEditorState((s) => s.future.length > 0);
  const making = useEditorState((s) => s.quote?.status === "making");
  const price = usePrice();
  return (
    <header className="relative z-30 flex h-12 flex-shrink-0 items-center gap-1 bg-ink pl-2 pr-2 text-white sm:h-14 sm:gap-2 sm:pl-4 sm:pr-3">
      <a href="/" aria-label="Print Yours home" className="flex-shrink-0 rounded-md p-1 text-white transition hover:text-flame max-sm:[&_svg+svg]:hidden [&_svg:first-child]:h-7 sm:[&_svg:first-child]:h-8">
        <Logo />
      </a>
      <div className="mx-1 hidden h-7 w-px flex-shrink-0 bg-white/15 sm:block" />
      <div className="min-w-0 flex-1 sm:max-w-sm">
        <p className="hidden px-1.5 font-mono text-[10px] uppercase leading-none tracking-[0.18em] text-flame sm:block">Design your own</p>
        <NameField />
      </div>
      <div className="flex flex-shrink-0 items-center sm:ml-auto">
        <IconButton label="Undo" keys="Ctrl Z" onClick={() => editor.undo()} disabled={!canUndo}><Undo2 size={18} /></IconButton>
        <IconButton label="Redo" keys="Ctrl Shift Z" onClick={() => editor.redo()} disabled={!canRedo}><Redo2 size={18} /></IconButton>
        <div className="mx-1 hidden h-6 w-px bg-white/15 sm:block" />
        <FileMenu />
      </div>
      <button
        type="button"
        onClick={() => editor.openQuote()}
        disabled={making}
        className="ml-1 flex h-9 flex-shrink-0 items-center gap-2 rounded-full bg-flame px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-flame-600 disabled:opacity-70 sm:px-4"
      >
        {making ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
        <span className="sm:hidden">Quote</span>
        <span className="hidden sm:inline">Get a quote</span>
        {price && <span className="rounded-full bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-medium" aria-label={`about ${priceText(price)}`}>≈{priceText(price)}</span>}
      </button>
    </header>
  );
}
