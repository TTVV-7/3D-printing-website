import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../src/index.css";
import topo from "./topo.json";
import { Header } from "../src/components/Header.jsx";
import { Start } from "../src/components/Start.jsx";
import { CustomWork } from "../src/components/CustomWork.jsx";
import { ShopShelves } from "../src/components/ShopShelves.jsx";
import { About, Details } from "../src/components/About.jsx";
import { Footer } from "../src/components/Footer.jsx";

// Nothing is sent from a preview. Files still get their instant estimate,
// which is worked out in the browser.
const real = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url, location.href);
  if (url.pathname.endsWith("/topo/north-shore.bin")) return new Response(Uint8Array.from(atob(topo.b64), (c) => c.charCodeAt(0)));
  if (!url.pathname.startsWith("/api/")) return real(input, init);
  return Response.json({ on: false }, { status: 404 });
};

function Preview() {
  const [note, setNote] = useState("");
  useEffect(() => {
    const click = (e) => {
      const a = e.target.closest?.("a[href]");
      const href = a?.getAttribute("href");
      if (!href?.startsWith("/")) return;
      e.preventDefault();
      if (href.startsWith("/#")) return void (location.hash = href.slice(1));
      setNote(`“${(a.getAttribute("aria-label") || a.textContent).trim().slice(0, 60)}” opens its own page. Only the home page is in this preview.`);
    };
    const submit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setNote("This is where the request would come to you. Nothing was sent.");
    };
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("submit", submit, true);
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 5000);
    return () => clearTimeout(t);
  }, [note]);
  return (
    <>
      <Header />
      <main><Start /><CustomWork /><ShopShelves /><About /><Details /></main>
      <Footer />
      <p role="status" className={note ? "fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-md rounded-xl bg-white px-4 py-3 text-ink shadow-2xl ring-1 ring-ink/15" : "sr-only"}>{note}</p>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Preview />);
