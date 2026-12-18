// The editor's side of the public gallery (server: cloudflare/gallery.js).
// A design is private until its maker posts it: File > Post to the gallery
// sends the design, a picture, a title and an optional note. Posting again
// updates the same post, and it can be taken down at any time. Anyone can
// open a post in the editor as their own copy (/design/?remix=<slug>).

import { newUid, readDoc } from "../model/doc.js";
import { liveBodies } from "./editor.js";

export const GALLERY = import.meta.env.VITE_ACCOUNTS === "1";

const say = async (res, fallback) => {
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error || fallback);
  return body;
};

// What the post's card says about the design: its overall size and how many parts.
export function facts(state) {
  const bodies = liveBodies(state.built).filter((b) => !state.hidden?.[b.id]);
  if (!bodies.length) return { size: null, parts: 0 };
  const min = [0, 1, 2].map((i) => Math.min(...bodies.map((b) => b.bbox.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...bodies.map((b) => b.bbox.max[i])));
  const size = `${max.map((v, i) => Math.round(v - min[i])).join(" × ")} mm`;
  return { size, parts: bodies.length };
}

// This account's post of the design open now, or null.
export async function myPost(uid, fetchFn = globalThis.fetch) {
  const res = await fetchFn(`/api/gallery/mine?uid=${encodeURIComponent(uid)}`, { credentials: "same-origin" });
  return res.ok ? ((await res.json()).post ?? null) : null;
}

export async function postDesign(editor, { title, note, preview }, fetchFn = globalThis.fetch) {
  const s = editor.get();
  if (!s.doc.features.length) throw new Error("Make a part first, then post it.");
  const { size, parts } = facts(s);
  const res = await fetchFn("/api/gallery", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc: s.doc, title, note, preview, size, parts }),
  });
  if (res.status === 401) throw new Error("Sign in first: posting needs an account, so only you can take it down.");
  const out = await say(res, "The post didn't go through. Try again in a moment.");
  editor.track?.("Design posted", { parts });
  return out;
}

export async function takeDown(slug, fetchFn = globalThis.fetch) {
  const res = await fetchFn(`/api/gallery?slug=${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "same-origin" });
  return say(res, "It couldn't be taken down. Try again in a moment.");
}

// /design/?remix=<slug>: a post from the gallery, opened as the visitor's own
// copy (a new design, so changing it never touches the post). Its maker gets
// their own design back instead, so their changes can update the post.
export async function openFromGallery(editor, slug, { quote = false, fetchFn = globalThis.fetch } = {}) {
  try {
    const res = await fetchFn(`/api/gallery/item?slug=${encodeURIComponent(slug)}&remix=1`, { credentials: "same-origin" });
    if (res.status === 404) return editor.toast("That design isn't in the gallery any more.", "error");
    const { post } = await say(res, "The gallery didn't answer.");
    const doc = readDoc(post.yours ? post.data : { ...post.data, uid: newUid() });
    editor.open(doc, post.yours ? `Opened your post, ${post.title}.` : `Opened ${post.title} from the gallery. This copy is yours to change.`);
    if (quote) editor.openQuote();
  } catch (err) {
    editor.toast(`Couldn't open that design: ${err.message}`, "error");
  }
}
