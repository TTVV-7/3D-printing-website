import React from "react";
import ReactDOM from "react-dom/client";
import { track as send } from "@vercel/analytics";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { personalise } from "../../site.config.js";
import { createKernel } from "./kernel/client.js";
import { createEditor } from "./state/editor.js";
import { openFromAccount, signedIn, syncToAccount } from "./state/account.js";
import { openFromGallery } from "./state/gallery.js";
import { DesignApp } from "./ui/DesignApp.jsx";
import "../index.css";
import "./design.css";

// The /design page: a CAD editor in the browser. The geometry engine
// (Manifold, WebAssembly) runs in a worker; the design is kept in this
// browser and goes to the quote form as a 3MF. One editor for the page's
// life, made outside React so it isn't made twice.
let editor = null;
// Every step the editor reports carries `run`, a random id for this page load
// kept only in memory (no cookie, nothing stored), so the admin stats can say
// how many of the people who opened the editor went on to build, export or
// quote, cookies accepted or not.
const run = Math.random().toString(36).slice(2, 12);
const track = (name, props = {}) => send(name, { ...props, run });
const kernel = createKernel({ onStatus: (status, message) => editor?.kernelStatus(status, message) });
editor = createEditor({ kernel, filaments: personalise.filaments, track });

document.body.classList.add("dz-app");
// /design/?debug puts the editor and the view on window.__dz, for poking at from the console.
if (/[?&]debug\b/.test(location.search)) window.__dz = { editor, kernel };
// /design/?start=keyring (pettag, stencil), from the home page, opens on that
// template; the design from last time is one Undo away. Taken off the address
// so a reload keeps whatever has been made since.
// /design/?open=<id>, from the account page, opens a saved design the same way,
// and /design/?remix=<slug> a copy of a post in the gallery (&quote=1 then
// opens the quote form for it).
const query = new URLSearchParams(location.search);
const start = query.get("start");
const open = query.get("open");
const remix = query.get("remix");
const quote = query.has("quote");
// How this visit to the editor began, for the stats.
track("Design opened", { how: start ? `template: ${start}` : open ? "saved design" : remix ? "gallery remix" : "direct" });
if (start || open || remix) {
  for (const k of ["start", "open", "remix", "quote"]) query.delete(k);
  const rest = query.toString().replace(/=(?=&|$)/g, "");
  history.replaceState(history.state, "", `${location.pathname}${rest ? `?${rest}` : ""}${location.hash}`);
  if (start) editor.useTemplate(start, { fresh: true });
  if (remix && import.meta.env.VITE_ACCOUNTS === "1") openFromGallery(editor, remix, { quote });
}
// Signed in (accounts are in the Cloudflare build only), designs are saved to
// the account as well. Signed out, nothing changes: the editor never asks.
let account = null;
if (import.meta.env.VITE_ACCOUNTS === "1") {
  signedIn().then((user) => {
    if (!user) return open && editor.toast("Sign in on your account page to open your saved designs.", "error");
    account = syncToAccount(editor);
    if (window.__dz) window.__dz.account = account;
    if (open) openFromAccount(editor, open);
  });
}
window.addEventListener("pagehide", () => {
  editor.saveNow();
  account?.flush();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <DesignApp editor={editor} />
    <CookieBanner />
    <ConsentAnalytics />
  </React.StrictMode>,
);
