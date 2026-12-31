// "Get a quote": the site's own quote form in a panel over the editor, the
// design attached as a 3MF (every part in its colour) and a summary of it in
// the details, so the request lands in the admin panel like any other,
// tagged "Design your own: ".

import { useEffect, useRef } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import { QuoteForm } from "../../components/QuoteForm.jsx";
import { useEditor, useEditorState } from "./context.js";

export function QuoteDrawer() {
  const editor = useEditor();
  const quote = useEditorState((s) => s.quote);
  const panel = useRef(null);
  const open = Boolean(quote);
  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);
  if (!quote) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close the quote" className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-[2px]" onClick={() => editor.closeQuote()} />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="dz-quote-title" className="relative flex h-full w-full max-w-xl flex-col bg-paper shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3 border-b border-ink/10 bg-white px-5 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-flame">Free quote</p>
            <h2 id="dz-quote-title" className="mt-1 text-xl font-bold">Get your design printed</h2>
          </div>
          <button type="button" onClick={() => editor.closeQuote()} className="rounded-lg p-2 text-ink/45 transition hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {quote.status === "making" ? (
            <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink/60">
              <Loader2 size={18} className="animate-spin text-flame" /> Getting your design ready…
            </p>
          ) : (
            <>
              <div className="mb-4 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-ink/5">
                <p className="flex items-center gap-2 font-medium">
                  <Paperclip size={15} className="text-flame" /> {quote.file.name} is attached
                </p>
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink/65">
                  {quote.parts.map((p, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full border border-ink/20" style={{ background: p.colour?.hex }} />
                      {p.name}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-ink/50">Each part prints in its colour, up to four in one print. Black and white are free, and each other colour adds $1 to the order ($2 in PETG, $5 in TPU). I check every design before quoting and will tell you if anything needs changing.</p>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/5 sm:p-6">
                <QuoteForm
                  key={quote.file.lastModified}
                  initialFiles={[quote.file]}
                  initialDetails={quote.details}
                  titlePrefix="Design your own: "
                  detailsLabel="About this part"
                  detailsPlaceholder="What it's for, how strong it needs to be, anything I should know."
                  filesHint="(your design is attached as a 3MF; add photos or other files if you like)"
                  submitLabel="Send my design for a quote"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
