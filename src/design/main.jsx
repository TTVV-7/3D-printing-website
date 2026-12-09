import React from "react";
import ReactDOM from "react-dom/client";
import { track } from "@vercel/analytics";
import { CookieBanner } from "../components/CookieBanner.jsx";
import { ConsentAnalytics } from "../components/ConsentAnalytics.jsx";
import { personalise } from "../../site.config.js";
import { createKernel } from "./kernel/client.js";
import { createEditor } from "./state/editor.js";
import { DesignApp } from "./ui/DesignApp.jsx";
import "../index.css";
import "./design.css";

// The /design page: a CAD editor in the browser. The geometry engine
// (Manifold, WebAssembly) runs in a worker; the design is kept in this
// browser and goes to the quote form as a 3MF. One editor for the page's
// life, made outside React so it isn't made twice.
let editor = null;
const kernel = createKernel({ onStatus: (status, message) => editor?.kernelStatus(status, message) });
editor = createEditor({ kernel, filaments: personalise.filaments, track });

document.body.classList.add("dz-app");
// /design/?debug puts the editor and the view on window.__dz, for poking at from the console.
if (/[?&]debug\b/.test(location.search)) window.__dz = { editor, kernel };
// /design/?start=keyring (pettag, stencil), from the home page, opens on that
// template; the design from last time is one Undo away. Taken off the address
// so a reload keeps whatever has been made since.
const query = new URLSearchParams(location.search);
const start = query.get("start");
if (start) {
  query.delete("start");
  const rest = query.toString().replace(/=(?=&|$)/g, "");
  history.replaceState(history.state, "", `${location.pathname}${rest ? `?${rest}` : ""}${location.hash}`);
  editor.useTemplate(start, { fresh: true });
}
window.addEventListener("pagehide", () => editor.saveNow());

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <DesignApp editor={editor} />
    <CookieBanner />
    <ConsentAnalytics />
  </React.StrictMode>,
);
