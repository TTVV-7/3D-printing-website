import { useEffect, useRef } from "react";
import { ChevronDown, Star } from "lucide-react";
import { estimate, filamentTypes, personalise, pricing, reviews, site } from "../../site.config.js";
import { MATERIALS, SPECS } from "./Materials.jsx";

const link = "font-medium underline decoration-flame underline-offset-4 hover:text-flame-600";
const spots = site.pickupSpots.map((s) => s.name).join(" or ");

// Reviews and who's behind the shop, side by side.
export function About() {
  return (
    <section className="py-14 sm:py-20">
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div id="about">
          <h2 className="text-3xl font-bold sm:text-4xl">About</h2>
          <img
            src="/work/tree-magnets-plate.webp"
            alt="A printer bed full of tree magnets in greens and browns"
            loading="lazy"
            className="mt-6 aspect-[16/9] w-full rounded-xl object-cover"
          />
          <div className="mt-5 max-w-prose space-y-3 leading-relaxed text-ink/80">
            <p>
              Print Yours is a small shop in {site.pickupSpots[0].area}, {site.city}. You write to the person who
              checks your file, runs the printer and packs the order.
            </p>
            <p>
              Pick your order up free in {spots}, or have it mailed anywhere in Canada. Some of the designs in the shop are
              also free to download from{" "}
              <a href={site.social.makerworld} target="_blank" rel="noopener noreferrer" className={link}>MakerWorld</a>, if you
              have a printer of your own.
            </p>
          </div>
        </div>

        <div id="reviews">
          <h2 className="text-3xl font-bold sm:text-4xl">Reviews</h2>
          <ul className="mt-6 divide-y divide-ink/15 border-y border-ink/15">
            {reviews.items.map((r) => (
              <li key={r.name} className="py-6">
                <span className="flex gap-0.5 text-flame" role="img" aria-label={`${r.rating} out of 5 stars`}>
                  {Array.from({ length: r.rating }, (_, i) => <Star key={i} size={16} fill="currentColor" />)}
                </span>
                <blockquote className="mt-2 leading-relaxed sm:text-lg">“{r.text}”</blockquote>
                <p className="mt-2 text-ink/65">{r.name}, on {r.source}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
            <a href={reviews.googleUrl} target="_blank" rel="noopener noreferrer" className={link}>Read them on Google</a>
            <a href={reviews.googleReviewUrl} target="_blank" rel="noopener noreferrer" className={link}>Leave a review</a>
          </p>
        </div>
      </div>
    </section>
  );
}

function Row({ id, title, note, children }) {
  return (
    <details id={id} className="group border-b border-ink/15">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-xl font-semibold">{title}</span>
          <span className="mt-0.5 block text-ink/65">{note}</span>
        </span>
        <ChevronDown size={22} className="flex-none text-ink/50 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-8 pt-1">{children}</div>
    </details>
  );
}

// What custom work costs, on the Custom page.
export function Costs() {
  return (
    <section id="services" className="py-14 sm:py-20">
      <div className="container-page">
        <h2 className="text-3xl font-bold sm:text-4xl">What it costs</h2>
        <p className="mb-8 mt-2 text-ink/70 sm:text-lg">Most small parts land between $10 and $40.</p>
        <div className="grid gap-8 md:grid-cols-3">
          {pricing.services.map((s) => (
            <div key={s.key}>
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <p className="mt-1"><span className="font-display text-2xl font-bold">{s.price}</span> <span className="text-ink/65">{s.unit}</span></p>
              <p className="mt-2 leading-relaxed text-ink/75">{s.body}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-ink/75 marker:text-flame">
                {s.includes.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-ink/75">{pricing.extras.join(". ")}. All prices in CAD.</p>
      </div>
    </section>
  );
}

// The 3D printing details, folded up: materials and colours, sizes.
// A link to #materials opens it.
export function Details() {
  const box = useRef(null);
  useEffect(() => {
    const show = () => {
      const row = location.hash && box.current?.querySelector(`details${CSS.escape(location.hash).replace("\\#", "#")}`);
      if (row) {
        row.open = true;
        row.scrollIntoView();
      }
    };
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);

  return (
    <section className="bg-white py-14 sm:py-20">
      <div ref={box} className="container-page">
        <h2 className="text-3xl font-bold sm:text-4xl">3D printing in Vancouver, up close</h2>
        <p className="mt-2 max-w-2xl text-ink/70 sm:text-lg">
          Everything here is 3D printed: built up in thin layers, in up to {personalise.maxColours} colours at once, with no paint.
        </p>
        <div className="mt-7 border-t border-ink/15">
          <Row id="materials" title="Materials and colours" note="PLA, PETG and flexible TPU, in almost any colour.">
            <div className="grid gap-8 md:grid-cols-3">
              {MATERIALS.map((m) => (
                <div key={m.name}>
                  <h3 className="text-lg font-semibold">{m.name}</h3>
                  <p className="mt-1 text-ink/75">{m.best}</p>
                  <ul className="mt-3 space-y-2">
                    {filamentTypes.find((t) => t.name === m.name).varieties.map((v) => (
                      <li key={v.name} className="flex gap-2.5 leading-snug">
                        <span className="mt-0.5 h-5 w-5 flex-none rounded-full ring-1 ring-ink/15" style={{ background: v.swatch }} aria-hidden="true" />
                        <span><span className="font-medium">{v.name}</span>: <span className="text-ink/75">{v.note}</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <h3 className="mt-8 font-semibold">Always on the shelf</h3>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {personalise.filaments.map((f) => (
                <li key={f.key} className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full ring-1 ring-ink/15" style={{ background: f.hex }} aria-hidden="true" />
                  {f.name}
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-prose text-ink/75">
              Black and white are free. Each other colour adds ${estimate.materials.PLA.perColour} to the order in PLA, $
              {estimate.materials.PETG.perColour} in PETG or ${estimate.materials.TPU.perColour} in TPU. Need a colour that isn't here? Ask, and I'll see if it can be ordered in.
            </p>
          </Row>

          <Row title="Size, detail and timing" note={`Parts up to ${estimate.maxSizeMm} mm a side. Most jobs take 3 to 5 days.`}>
            <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
              {SPECS.map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-ink/65">{label}</dt>
                  <dd className="mt-0.5 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </Row>
        </div>
      </div>
    </section>
  );
}
