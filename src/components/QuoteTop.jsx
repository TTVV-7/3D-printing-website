import { useEffect, useRef, useState } from "react";
import { MapPin, Truck, X } from "lucide-react";
import { clsx } from "clsx";
import { QuoteForm } from "./QuoteForm.jsx";
import { site } from "../../site.config.js";

const spots = site.pickupSpots.map((s) => s.name).join(" and ");

// Form wording when someone arrives with a design they made here. The prefix
// tags the request in the admin panel and email.
const DESIGN = {
  detailsLabel: "What did you design?",
  detailsPlaceholder: "e.g. Name keyring for Maya, pink letters on a white base.",
  submitLabel: "Send my design",
  titlePrefix: "Design your own: ",
};

// Contour lines of the North Shore Mountains (TopoScene.js), behind the
// words. One screen tall however long the form gets.
function Contours() {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let scene;
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./TopoScene.js")
      .then(({ mountTopo }) => (cancelled ? null : mountTopo(canvasRef.current, { reducedMotion })))
      .then((s) => {
        if (!s) return;
        if (cancelled) return s.dispose();
        scene = s;
        setReady(true);
      })
      .catch((err) => console.warn("Background skipped:", err));
    return () => {
      cancelled = true;
      scene?.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={clsx("absolute inset-x-0 top-0 h-[100svh] w-full transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
    />
  );
}

function WhereTo() {
  return (
    <ul className="mt-4 flex flex-col gap-x-7 gap-y-1.5 font-medium sm:flex-row">
      <li className="flex items-center gap-2"><Truck size={18} aria-hidden className="flex-none text-flame" /> Made in {site.city}, shipped across Canada</li>
      <li className="flex items-center gap-2"><MapPin size={18} aria-hidden className="flex-none text-flame" /> Free pickup in {spots}</li>
    </ul>
  );
}

// The file box. The rest of the quote form opens once something is in it.
function QuoteBox() {
  const [design, setDesign] = useState(false);

  useEffect(() => {
    const on = () => setDesign(true);
    window.addEventListener("quote:design", on);
    return () => window.removeEventListener("quote:design", on);
  }, []);

  return (
    <>
      {design && (
        <p className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-flame-100 px-4 py-2 text-sm font-medium">
          Sending a design from the designer
          <button type="button" onClick={() => setDesign(false)} className="flex items-center gap-1 text-ink/60 hover:text-ink">
            Not a design <X size={14} />
          </button>
        </p>
      )}
      <QuoteForm short {...(design ? DESIGN : {})} />
    </>
  );
}

// The top of the home page and of the Custom page: a short line, then the
// file box.
export function QuoteTop({ title }) {
  return (
    <section id="top" className="relative overflow-hidden bg-ink pb-14 pt-24 text-white sm:pb-20 sm:pt-32">
      <Contours />
      <div className="container-page relative">
        <div id="quote" className="mx-auto max-w-3xl scroll-mt-24">
          <h1 className="text-4xl font-bold leading-[1.05] sm:text-5xl">{title}</h1>
          <p className="mt-3 max-w-xl text-white/75 sm:text-lg">
            Start with a model, a photo or a rough drawing. Quotes are free, and nothing gets made until you've
            said yes to the price.
          </p>
          <WhereTo />
          <div className="mt-7 rounded-3xl bg-white p-4 text-ink shadow-2xl shadow-black/30 sm:p-6">
            <QuoteBox />
          </div>
        </div>
      </div>
    </section>
  );
}
