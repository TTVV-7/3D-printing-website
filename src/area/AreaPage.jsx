import { ArrowRight, Check, MapPin, PenTool, Sparkles } from "lucide-react";
import { Services } from "../components/Services.jsx";
import { work } from "../work.js";
import { AREAS, areaKeys, areaPath, faqFor, spotFor } from "./areas.js";

// A pickup-area landing page (/3d-printing/<area>/): what's printed, where
// pickup is, prices and questions, with the quote form one click away on the
// home page. The words for each area are in areas.js.
const POINTS = ["Free quote in 1 business day", "Up to 4 colours in one print", "Free pickup, or shipped across Canada"];

export function AreaPage({ area }) {
  const a = AREAS[area];
  const spot = spotFor(area);
  const others = areaKeys.filter((k) => k !== area);
  const photos = work.slice(0, 6);
  return (
    <>
      <section className="bg-ink pb-16 pt-28 text-white sm:pb-20 sm:pt-36">
        <div className="container-page">
          <p className="eyebrow flex items-center gap-2">
            <MapPin size={14} /> {spot.name}
            {spot.area ? ` · ${spot.area}` : ""}
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-[1.05] sm:text-5xl lg:text-6xl">{a.h1}</h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">{a.lead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="/#quote" className="btn-primary">
              Get a free quote <ArrowRight size={18} />
            </a>
            <a href="/design/" className="btn-outline-light">
              <Sparkles size={18} className="text-flame" /> Design your own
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
      </section>

      <section className="bg-paper py-14 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Pickup in {spot.name}</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Where and how</h2>
            <p className="mt-4 leading-relaxed text-ink/70">{a.where}</p>
            <ol className="mt-6 space-y-3 text-ink/75">
              <li><span className="font-semibold text-ink">1. Send it.</span> An STL or 3MF, a MakerWorld or Printables link, or photos and measurements if you have no model.</li>
              <li><span className="font-semibold text-ink">2. Get a price.</span> An exact quote within one business day. Nothing is printed until you say yes.</li>
              <li><span className="font-semibold text-ink">3. Pick it up.</span> Choose {spot.name} under "Getting it to you" on the quote form, or have it shipped.</li>
            </ol>
          </div>
          <div className="grid grid-cols-3 gap-2 self-start">
            {photos.map((p) => (
              <img key={p.photo} src={p.photo} alt={p.alt} loading="lazy" className="aspect-square w-full rounded-xl object-cover" style={p.focus ? { objectPosition: p.focus } : undefined} />
            ))}
          </div>
        </div>
      </section>

      <Services />

      <section className="py-14 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-[2fr_3fr]">
          <div>
            <p className="eyebrow">No model yet?</p>
            <h2 className="mt-3 text-3xl font-bold">Design it yourself, free</h2>
            <p className="mt-4 leading-relaxed text-ink/70">
              The free designer on this site runs in your browser, with no account: sketch a part with exact sizes, add a name in any of 48 typefaces or start from a keyring, a Gridfinity bin or a threaded jar, then send it straight for a quote and pick it up in {spot.name}.
            </p>
            <a href="/design/" className="btn-outline-dark mt-6 inline-flex h-11 px-5">
              <PenTool size={16} /> Open the designer
            </a>
            <p className="mt-8 text-sm text-ink/60">
              Also: <a href="/gridfinity/" className="underline hover:text-flame">Gridfinity bins made to fit your drawer</a> and{" "}
              <a href="/models/" className="underline hover:text-flame">ready-to-print models</a>.
            </p>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Questions</h2>
            <dl className="mt-4 divide-y divide-ink/10">
              {faqFor(area).map((f) => (
                <div key={f.q} className="py-4">
                  <dt className="font-semibold">{f.q}</dt>
                  <dd className="mt-1.5 leading-relaxed text-ink/70">{f.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="bg-ink py-12 text-white">
        <div className="container-page flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Ready when you are</h2>
            <p className="mt-2 text-white/65">
              Also free pickup in{" "}
              {others.map((k, i) => (
                <span key={k}>
                  {i > 0 && (i === others.length - 1 ? " and " : ", ")}
                  <a href={areaPath(k)} className="text-white underline hover:text-flame">{spotFor(k).name}</a>
                </span>
              ))}
              .
            </p>
          </div>
          <a href="/#quote" className="btn-primary">
            Get a free quote <ArrowRight size={18} />
          </a>
        </div>
      </section>
    </>
  );
}
