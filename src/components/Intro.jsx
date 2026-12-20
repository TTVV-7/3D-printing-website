import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import { FreeTag } from "./Header.jsx";

const POINTS = ["Free quote in 1 business day", "Pickup in Vancouver, Burnaby or South Surrey", "No model? I can design it"];

// Full-screen opening: contour lines of the North Shore Mountains
// (TopoScene.js) behind the business name.
export function Intro() {
  const canvasRef = useRef(null);
  const layerRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let scene;
    let cancelled = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Set the layer readout directly so scrolling doesn't re-render React.
    const onLayer = (m) => {
      if (layerRef.current) layerRef.current.textContent = `${m} m`;
    };
    import("./TopoScene.js")
      .then(({ mountTopo }) => (cancelled ? null : mountTopo(canvasRef.current, { reducedMotion, onLayer })))
      .then((s) => {
        if (!s) return;
        if (cancelled) return s.dispose();
        scene = s;
        setReady(true);
      })
      .catch((err) => console.warn("Intro background skipped:", err));
    return () => {
      cancelled = true;
      scene?.dispose();
    };
  }, []);

  return (
    <section id="top" className="relative flex min-h-[100svh] items-center overflow-hidden bg-ink text-white">
      <canvas
        ref={canvasRef}
        aria-hidden
        className={clsx("absolute inset-0 h-full w-full transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
      />
      {/* Keeps the text readable over the lines. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_50%,rgba(12,26,46,0.85)_0%,rgba(12,26,46,0.4)_45%,transparent_75%)]"
      />

      <div className="container-page relative py-28">
        <p className="eyebrow">Print Yours · Vancouver, BC</p>
        <h1 className="mt-5 max-w-4xl text-4xl leading-[1.05] font-bold sm:text-5xl lg:text-6xl">
          Custom 3D printing in <span className="text-flame">Vancouver.</span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed sm:text-lg text-white/70">
          Broken clip, missing knob, a first prototype or fifty of the same part. Send a file, a
          link or just a photo and I'll quote it, or design your own part, name keyring or pet tag
          right in the browser.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href="#quote" className="btn-primary">
            Get a free quote <ArrowRight size={18} />
          </a>
          <a href="/design/" className="btn-outline-light">
            <Sparkles size={18} className="text-flame" /> Design your own <FreeTag />
          </a>
        </div>

        <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/65">
          {POINTS.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <Check size={16} className="text-flame" /> {p}
            </li>
          ))}
        </ul>
      </div>

      <p
        aria-hidden
        className={clsx(
          "absolute bottom-6 right-4 hidden text-right font-mono text-[11px] uppercase leading-relaxed tracking-widest text-white/40 transition-opacity duration-1000 sm:right-8 sm:block",
          ready ? "opacity-100" : "opacity-0",
        )}
      >
        North Shore Mountains · 49.37°N 123.08°W
        <br />
        Printing layer <span ref={layerRef} className="text-flame" />
      </p>

      <a
        href="#quote"
        aria-label="Scroll down"
        className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 font-mono text-[11px] uppercase tracking-widest text-white/50 hover:text-white"
      >
        Scroll
        <ChevronDown size={20} className="animate-bounce motion-reduce:animate-none" />
      </a>
    </section>
  );
}
