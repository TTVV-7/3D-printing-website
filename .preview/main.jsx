import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../src/index.css";
import topo from "./topo.json";
import { Header } from "../src/components/Header.jsx";
import { QuoteTop } from "../src/components/QuoteTop.jsx";
import { CustomWork } from "../src/components/CustomWork.jsx";
import { ShopShelves } from "../src/components/ShopShelves.jsx";
import { About, Details } from "../src/components/About.jsx";
import { Footer } from "../src/components/Footer.jsx";
import { CustomPage } from "../src/custom/Page.jsx";
import { ModelsPage } from "../src/models/ModelsPage.jsx";
import { ContentPage } from "../src/content/ContentPage.jsx";
import { hubs, pageFor } from "../src/content/pages.js";

// Nothing is sent from a preview. Files still get their instant estimate,
// which is worked out in the browser.
const real = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url, location.href);
  if (url.pathname.endsWith("/topo/north-shore.bin")) return new Response(Uint8Array.from(atob(topo.b64), (c) => c.charCodeAt(0)));
  if (!url.pathname.startsWith("/api/")) return real(input, init);
  return Response.json({ on: false }, { status: 404 });
};

navigator.sendBeacon = () => true;

// The site's own addresses don't exist here, so the preview keeps its own.
window.__at = new URL("/", "https://preview.invalid");
const Home = () => <><QuoteTop title="What do you need made?" /><CustomWork /><ShopShelves /><About /><Details /></>;
const pageOf = (p) => (p === "/" ? "home" : p === "/custom/" ? "custom" : p.startsWith("/models/") ? "shop" : hubs[p] || pageFor(p) ? p : null);

function Preview() {
  const [note, setNote] = useState("");
  const [at, setAt] = useState(window.__at);
  useEffect(() => {
    const show = (url, keep) => {
      const page = pageOf(url.pathname);
      const same = page === pageOf(window.__at.pathname) && url.search === window.__at.search;
      const model = page === "shop" && url.pathname !== "/models/";
      window.__at = url;
      setAt(url);
      setNote("");
      if (same) window.dispatchEvent(new Event("preview:pop"));
      if (keep || (same && model)) return;
      setTimeout(() => {
        const el = url.hash && document.getElementById(url.hash.slice(1));
        if (el?.tagName === "DETAILS") el.open = true;
        if (el) el.scrollIntoView({ behavior: same ? "smooth" : "instant" });
        else if (!same || !url.hash) window.scrollTo({ top: 0, behavior: "instant" });
      }, 80);
    };
    const go = (href, label = "That") => {
      const url = new URL(href, window.__at);
      if (!pageOf(url.pathname)) return setNote(`“${label}” is a page of its own on the site. It isn't in this preview.`);
      try { history.pushState({ at: url.href }, ""); } catch { /* no back button, then */ }
      show(url);
    };
    window.__go = go;
    // The shop opens and closes a model by changing the address.
    window.__push = (path) => { window.__at = new URL(path, window.__at); try { history.pushState({ at: window.__at.href }, ""); } catch { /* as above */ } };
    const back = (e) => show(new URL(e.state?.at || "https://preview.invalid/"), true);
    const click = (e) => {
      const a = e.target.closest?.("a[href]");
      const href = a?.getAttribute("href");
      if (!href || !/^[/#]/.test(href) || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      go(href === "#top" ? "/" : href, (a.getAttribute("aria-label") || a.textContent).trim().slice(0, 60));
    };
    const submit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setNote("This is where the request would come to you. Nothing was sent.");
    };
    window.addEventListener("popstate", back);
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 5000);
    return () => clearTimeout(t);
  }, [note]);
  const page = pageOf(at.pathname);
  return (
    <>
      <Header home={page === "home" ? "" : "/"} news={page !== "custom"} />
      <main key={page + at.search}>
        {page === "home" ? <Home /> : page === "custom" ? <CustomPage /> : page === "shop" ? <ModelsPage /> : <ContentPage path={at.pathname} />}
      </main>
      <Footer home={page === "home" || page === "custom" ? "" : "/"} />
      <p role="status" className={note ? "fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-md rounded-xl bg-white px-4 py-3 text-ink shadow-2xl ring-1 ring-ink/15" : "sr-only"}>{note}</p>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Preview />);
