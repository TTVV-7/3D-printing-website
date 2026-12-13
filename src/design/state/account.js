// A signed-in customer's parts go to their account too, under My designs on
// /account/, with a picture, so they can come back to them on any device.
// The editor never needs this: signed out (or in a build without accounts)
// it keeps the design in the browser only, as before.
//
// A design is saved once it's been changed (a template merely started, or
// last visit's design merely reopened, isn't), a few seconds after the
// changes stop, and as the page closes. Each design has one copy in the
// account, by its uid (model/doc.js).

import { readDoc } from "../model/doc.js";

const KIND = "part";

export async function signedIn(fetchFn = globalThis.fetch) {
  try {
    const res = await fetchFn("/api/account/me", { credentials: "same-origin" });
    if (!res.ok) return null;
    return (await res.json()).user ?? null;
  } catch {
    return null;
  }
}

export function syncToAccount(editor, { fetch: fetchFn = globalThis.fetch, delay = 4000, settle = 800 } = {}) {
  let timer = null;
  let dirty = false;
  let sent = "";
  let told = false;
  let stopped = false;
  let waits = 0;

  const body = (preview) => {
    const doc = editor.get().doc;
    return { id: doc.uid, kind: KIND, title: doc.name, preview, data: doc };
  };

  async function save() {
    timer = null;
    const s = editor.get();
    if (stopped || !dirty || !s.doc.features.length) return;
    // Wait for the parts to be built, so the picture shows them (but not
    // for ever: a design that can't be built is still worth keeping).
    if ((s.building || s.builtDoc !== s.doc) && waits++ < 12) {
      timer = setTimeout(save, settle);
      return;
    }
    waits = 0;
    const text = JSON.stringify(s.doc);
    if (text === sent) return (dirty = false);
    dirty = false;
    try {
      const res = await fetchFn("/api/account/designs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body(editor.thumbnail?.(256) ?? null)),
      });
      if (res.status === 401) return (stopped = true);
      if (!res.ok) throw new Error(String(res.status));
      sent = text;
      if (!told) {
        told = true;
        editor.track?.("Design saved");
        editor.toast("Saved to your account: it's under My designs.");
      }
    } catch {
      // Offline or a hiccup: the next change tries again, and the browser has it meanwhile.
      dirty = true;
    }
  }

  const off = editor.store.subscribe((s, prev) => {
    if (s.doc === prev.doc) return;
    // A change to the same design, not a new one, a template or a design opened.
    if (s.doc.uid !== prev.doc.uid) return;
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(save, delay);
  });

  // The page is closing: send what's unsaved, without a picture if it's
  // too big to go with the page (keepalive sends at most 64 KB).
  function flush() {
    const s = editor.get();
    if (stopped || !dirty || !s.doc.features.length || JSON.stringify(s.doc) === sent) return;
    clearTimeout(timer);
    let payload = JSON.stringify(body(editor.thumbnail?.(256) ?? null));
    if (payload.length > 60000) payload = JSON.stringify(body(null));
    try {
      fetchFn("/api/account/designs", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: payload, keepalive: payload.length < 64000 }).catch(() => {});
      dirty = false;
    } catch {
      // Nothing more to do as the page goes.
    }
  }

  return { save, flush, stop: () => (off(), clearTimeout(timer), (stopped = true)) };
}

// /design/?open=<id> from the account page: that design, back in the editor.
export async function openFromAccount(editor, id, fetchFn = globalThis.fetch) {
  try {
    const res = await fetchFn(`/api/account/designs?id=${encodeURIComponent(id)}`, { credentials: "same-origin" });
    if (res.status === 401) return editor.toast("Sign in on the account page to open your saved designs.", "error");
    if (!res.ok) return editor.toast("That design isn't in your account any more.", "error");
    const { design } = await res.json();
    editor.open(readDoc(design.data), `Opened ${design.title || "your design"} from your account.`);
  } catch (err) {
    editor.toast(`Couldn't open that design: ${err.message}`, "error");
  }
}
