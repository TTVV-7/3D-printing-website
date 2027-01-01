import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "./store.js";
import { syncToAccount, openFromAccount } from "./account.js";
import { emptyDoc, readDoc } from "../model/doc.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fakeEditor(doc = emptyDoc()) {
  const store = createStore({ doc, built: null, builtDoc: doc, building: false });
  const toasts = [];
  return {
    store,
    get: store.get,
    toasts,
    toast: (t) => toasts.push(t),
    thumbnail: () => "data:image/jpeg;base64,AAAA",
    // An edit to the same design, already built.
    edit(patch) {
      const next = { ...store.get().doc, ...patch };
      store.set({ doc: next, builtDoc: next });
    },
    open(d, note) {
      store.set({ doc: d, builtDoc: d });
      toasts.push(note);
    },
  };
}

function fakeFetch(status = 200, reply = { ok: true }) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, ...init, json: init.body ? JSON.parse(init.body) : null });
    return { ok: status < 300, status, json: async () => reply };
  };
  fn.calls = calls;
  return fn;
}

const part = { id: "f1", type: "box", size: [10, 10, 10] };

test("an edit to a design saves it to the account, with its picture, once", async () => {
  const editor = fakeEditor();
  const fetch = fakeFetch();
  syncToAccount(editor, { fetch, delay: 5 });
  editor.edit({ features: [part] });
  editor.edit({ name: "Bracket" });
  await wait(30);
  assert.equal(fetch.calls.length, 1);
  const sent = fetch.calls[0].json;
  assert.equal(fetch.calls[0].url, "/api/account/designs");
  assert.equal(sent.kind, "part");
  assert.equal(sent.id, editor.get().doc.uid);
  assert.equal(sent.title, "Bracket");
  assert.match(sent.preview, /^data:image\/jpeg/);
  assert.equal(sent.data.features.length, 1);
  assert.equal(editor.toasts.length, 1);
  // Nothing new: nothing sent.
  editor.edit({});
  await wait(30);
  assert.equal(fetch.calls.length, 1);
});

test("a new design, a template or a reopened design isn't saved until it's changed", async () => {
  const editor = fakeEditor();
  const fetch = fakeFetch();
  syncToAccount(editor, { fetch, delay: 5 });
  const fresh = { ...emptyDoc("Keyring"), features: [part] };
  editor.store.set({ doc: fresh, builtDoc: fresh });
  await wait(30);
  assert.equal(fetch.calls.length, 0);
  editor.edit({ name: "My keyring" });
  await wait(30);
  assert.equal(fetch.calls.length, 1);
  assert.equal(fetch.calls[0].json.id, fresh.uid);
});

test("an empty design isn't saved, and a sign-out stops the saving", async () => {
  const editor = fakeEditor();
  const fetch = fakeFetch(401);
  syncToAccount(editor, { fetch, delay: 5 });
  editor.edit({ name: "Nothing yet" });
  await wait(30);
  assert.equal(fetch.calls.length, 0);
  editor.edit({ features: [part] });
  await wait(30);
  editor.edit({ name: "Again" });
  await wait(30);
  assert.equal(fetch.calls.length, 1);
});

test("it waits for the parts to be built before taking the picture", async () => {
  const editor = fakeEditor();
  const fetch = fakeFetch();
  syncToAccount(editor, { fetch, delay: 5, settle: 10 });
  const next = { ...editor.get().doc, features: [part] };
  editor.store.set({ doc: next, building: true });
  await wait(30);
  assert.equal(fetch.calls.length, 0);
  editor.store.set({ building: false, builtDoc: next });
  await wait(40);
  assert.equal(fetch.calls.length, 1);
});

test("a design keeps its uid through a file, and gets one if it had none", () => {
  const doc = emptyDoc();
  assert.match(doc.uid, /^[\w-]{4,40}$/);
  assert.notEqual(emptyDoc().uid, doc.uid);
  assert.equal(readDoc(JSON.stringify(doc)).uid, doc.uid);
  const { uid, ...old } = doc;
  assert.match(readDoc(old).uid, /^[\w-]{4,40}$/);
});

test("a design opened from the account comes back whole", async () => {
  const editor = fakeEditor();
  const saved = { ...emptyDoc("Hook"), features: [part] };
  const fetch = fakeFetch(200, { design: { id: "abc-1", title: "Hook", data: saved } });
  await openFromAccount(editor, "abc-1", fetch);
  assert.equal(fetch.calls[0].url, "/api/account/designs?id=abc-1");
  assert.equal(editor.get().doc.uid, saved.uid);
  assert.equal(editor.get().doc.features.length, 1);
  assert.match(editor.toasts[0], /Hook/);
});
