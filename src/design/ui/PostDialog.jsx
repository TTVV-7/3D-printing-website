// File > Post to the gallery: a design goes public only from here. It asks
// for a title and an optional note, says plainly what will be shown (the
// picture, the title, the note and the design, never who made it), and
// afterwards gives the link and a way to take the post down.

import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Globe2, Loader2, Trash2, X } from "lucide-react";
import { useEditor, useEditorState } from "./context.js";
import { signedIn } from "../state/account.js";
import { myPost, postDesign, takeDown } from "../state/gallery.js";

function CopyLink({ url }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(url).then(() => setDone(true), () => {})}
      className="flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 px-3 text-sm font-medium hover:bg-ink/[0.04]"
    >
      {done ? <Check size={15} className="text-green-600" /> : <Copy size={15} />} {done ? "Copied" : "Copy link"}
    </button>
  );
}

export function PostDialog() {
  const editor = useEditor();
  const open = useEditorState((s) => s.posting);
  const doc = useEditorState((s) => s.doc);
  const [stage, setStage] = useState("checking"); // checking | signedOut | form | sending | done
  const [post, setPost] = useState(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    const d = editor.get().doc;
    setStage("checking");
    setError("");
    setPost(null);
    setTitle(d.name === "Untitled part" ? "" : d.name);
    setNote("");
    setPicture(editor.thumbnail?.(512) ?? null);
    panel.current?.focus();
    (async () => {
      const user = await signedIn();
      if (!live) return;
      if (!user) return setStage("signedOut");
      const had = await myPost(d.uid).catch(() => null);
      if (!live) return;
      if (had) {
        setPost(had);
        setTitle(had.title);
        setNote(had.note ?? "");
      }
      setStage("form");
    })();
    return () => {
      live = false;
    };
  }, [open, editor]);

  if (!open) return null;
  const close = () => editor.set({ posting: false });
  const link = post ? `${location.origin}/gallery/${post.slug}` : "";

  async function send(e) {
    e.preventDefault();
    if (!title.trim()) return setError("Give it a title.");
    setStage("sending");
    setError("");
    try {
      const res = await postDesign(editor, { title: title.trim(), note: note.trim(), preview: picture });
      setPost({ slug: res.slug, title: title.trim(), note: note.trim(), updated: res.updated });
      setStage("done");
    } catch (err) {
      setError(err.message);
      setStage("form");
    }
  }

  async function remove() {
    setRemoving(true);
    setError("");
    try {
      await takeDown(post.slug);
      setPost(null);
      setStage("form");
      editor.toast("Taken down: it's private again.");
    } catch (err) {
      setError(err.message);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-[2px]" onClick={close} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dz-post-title"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") close();
        }}
        className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-ink/10 px-5 py-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-flame">Gallery</p>
            <h2 id="dz-post-title" className="mt-1 text-xl font-bold">{stage === "done" ? (post?.updated ? "Your post is updated" : "It's in the gallery") : post ? "Your design is posted" : "Post your design"}</h2>
          </div>
          <button type="button" onClick={close} className="rounded-lg p-2 text-ink/45 transition hover:bg-ink/[0.06] hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {stage === "checking" && (
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-ink/60">
              <Loader2 size={18} className="animate-spin text-flame" /> One moment…
            </p>
          )}

          {stage === "signedOut" && (
            <>
              <p className="text-sm">Posting needs a free account, so only you can change or take down what you post. Your design stays here while you sign in.</p>
              <a href="/account/" target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-lg bg-flame px-4 text-sm font-semibold text-white hover:bg-flame-600">
                Sign in on your account page <ExternalLink size={15} />
              </a>
              <p className="text-xs text-ink/55">Then come back and post it. Without an account, everything you make stays in this browser and nobody else sees it.</p>
            </>
          )}

          {stage === "done" && (
            <>
              {picture && <img src={picture} alt="" className="mx-auto h-40 w-40 rounded-xl bg-paper object-cover ring-1 ring-ink/10" />}
              <p className="text-sm">Anyone with the link, or browsing the gallery, can see it and open their own copy in the editor. Changes you make later stay private until you post again.</p>
              <div className="flex flex-wrap gap-2">
                <a href={link} target="_blank" rel="noopener" className="flex h-9 items-center gap-1.5 rounded-lg bg-flame px-3 text-sm font-semibold text-white hover:bg-flame-600">
                  <Globe2 size={15} /> See it in the gallery
                </a>
                <CopyLink url={link} />
              </div>
            </>
          )}

          {(stage === "form" || stage === "sending") && (
            <form onSubmit={send} className="space-y-4">
              <div className="flex gap-4">
                {picture ? (
                  <img src={picture} alt="How it will look in the gallery" className="h-28 w-28 flex-shrink-0 rounded-xl bg-paper object-cover ring-1 ring-ink/10" />
                ) : (
                  <div className="flex h-28 w-28 flex-shrink-0 items-center justify-center rounded-xl bg-paper text-center text-xs text-ink/45 ring-1 ring-ink/10">No picture yet</div>
                )}
                <div className="min-w-0 flex-1 space-y-3">
                  <label className="block text-sm font-medium">
                    Title
                    <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Cable clip for a desk" className="mt-1 h-10 w-full rounded-lg border border-ink/15 px-3 text-sm font-normal outline-none focus:border-flame" />
                  </label>
                  <p className="text-xs text-ink/50">{doc.features.length ? "The picture is the view from the front corner." : "Make a part first."}</p>
                </div>
              </div>
              <label className="block text-sm font-medium">
                A note <span className="font-normal text-ink/45">(optional)</span>
                <textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="What it's for, what to change to fit yours…" className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm font-normal outline-none focus:border-flame" />
              </label>
              <div className="rounded-xl bg-paper px-4 py-3 text-xs leading-relaxed text-ink/70">
                <p className="font-semibold text-ink">What people will see</p>
                <p className="mt-1">The picture, title and note, and the design itself, so they can open a copy and change it. Never your name or email. Your other designs stay private, and you can take this down any time.</p>
              </div>
              {post && (
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <a href={link} target="_blank" rel="noopener" className="font-medium text-flame underline-offset-2 hover:underline">{link.replace(/^https?:\/\//, "")}</a>
                  <span className="text-ink/50">Posting again updates it.</span>
                </p>
              )}
              {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={stage === "sending" || !doc.features.length} className="flex h-10 items-center gap-2 rounded-lg bg-flame px-4 text-sm font-semibold text-white hover:bg-flame-600 disabled:opacity-60">
                  {stage === "sending" ? <Loader2 size={16} className="animate-spin" /> : <Globe2 size={16} />} {post ? "Update the post" : "Post it"}
                </button>
                {post ? (
                  <button type="button" onClick={remove} disabled={removing} className="flex h-10 items-center gap-2 rounded-lg border border-ink/15 px-4 text-sm font-medium hover:bg-ink/[0.04] disabled:opacity-60">
                    {removing ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Take it down
                  </button>
                ) : (
                  <button type="button" onClick={close} className="h-10 rounded-lg px-3 text-sm font-medium text-ink/60 hover:bg-ink/[0.04]">Keep it private</button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
