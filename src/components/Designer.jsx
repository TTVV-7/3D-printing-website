import { ArrowRight, ArrowUpRight, Check, ChevronDown, Layers, Library, Minus, PenLine, Smartphone, Type } from "lucide-react";
import { site } from "../../site.config.js";

// The Design your own section: the editor at /design/ first, a picture of it
// (public/designer/editor*.webp, screenshots of the editor itself) and the
// ready-made starts, which open it on a template (/design/?start=…, see
// src/design/main.jsx). The light-up sign, NFC fob and phone case are still
// made by the classic designer (site.config.js → designerUrl).
const EDITOR = "/design/";

const FEATURES = [
  { icon: PenLine, title: "Parametric, step by step", body: "Sketch on the bed or any face and extrude. Every step stays in the history: change one size and the part rebuilds." },
  { icon: Type, title: "Names in 48 typefaces", body: "Raised, engraved, or inlaid flush in a second colour, on any flat face." },
  { icon: Library, title: "Presets sized to print", body: "Dowels, bolts and nuts, threaded holes, inserts, magnet pockets and screw-top jars." },
  { icon: Layers, title: "Up to four colours", body: "By part or by layer height, for the same price as one colour." },
];

// Photos of the real prints; each opens the editor on its template.
const STARTS = [
  { key: "keyring", title: "Name keyring", image: "/designer/keyring.webp" },
  { key: "pettag", title: "Pet tag", image: "/designer/pet.webp" },
  { key: "stencil", title: "Stencil", image: "/designer/stencil.webp" },
];

const CLASSIC = [
  { href: `${site.designerUrl}/?shape=sign`, title: "Light-up sign", image: "/designer/sign.webp" },
  { href: `${site.designerUrl}/?shape=fob`, title: "NFC business fob", image: "/designer/nfc_fob.webp" },
  { href: `${site.designerUrl}/case`, title: "Phone case", icon: Smartphone },
];

// How the editor compares with Shapr3D, for people searching for a free
// alternative. Keep it honest: Shapr3D is a full professional CAD app, and
// the rows where it does more say so. Only rows we can stand behind:
// [ours, theirs]: true, false or text.
const COMPARE = [
  ["Price", "Free", "Subscription for the full app"],
  ["Account needed", "No", "Yes"],
  ["Runs in", "Any browser, phone included", "An installed app"],
  ["Sketch, extrude, holes and pockets", true, true],
  ["Parametric history: edit any step and the part rebuilds", true, true],
  ["Sketch constraints and driving dimensions", true, true],
  ["Fillets and chamfers", "Straight edges and round rims", true],
  ["Lofts and sweeps", false, true],
  ["Import STL, 3MF and STEP files", true, true],
  ["STEP export for engineering work", false, true],
  ["Printed and delivered for you", "Fixed-price quote, printed in Vancouver", false],
];

function Cell({ value }) {
  if (value === true) return <Check size={18} className="text-flame" aria-label="Yes" />;
  if (value === false) return <Minus size={18} className="text-white/30" aria-label="No" />;
  return <span>{value}</span>;
}

// Switches the quote form at the bottom of the page into "design" mode
// (see Quote.jsx) and lets the link scroll there.
const sendDesign = () => window.dispatchEvent(new Event("quote:design"));

const STEPS = [
  { title: "Design it", body: "Start from a blank part or a ready-made one and change anything." },
  { title: "Press Get a quote", body: "The design goes with your request, every part in its colour." },
  { title: "Get a fixed price", body: "I reply within one business day, then print it here in Vancouver." },
];

export function Designer() {
  return (
    <section id="design" className="relative overflow-hidden bg-ink py-16 text-white sm:py-24 layer-lines">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-flame/15 blur-[120px]"
      />
      <div className="container-page relative">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Design your own</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Design it in the browser. I'll print it.</h2>
            <p className="mt-4 text-white/65 sm:text-lg">
              A free parametric 3D modeller right here on the site. Sketch a part, put a name on it, add a
              thread or a dowel, change any step later, then send it for a fixed price.
            </p>
          </div>
          <a href={EDITOR} className="btn-primary self-start whitespace-nowrap lg:self-auto">
            Open the designer <ArrowRight size={18} />
          </a>
        </div>

        <a
          href={EDITOR}
          className="group mt-10 block overflow-hidden rounded-2xl bg-paper shadow-2xl shadow-black/40 ring-1 ring-white/15 transition hover:ring-flame/60 sm:rounded-3xl"
        >
          <picture>
            <source media="(max-width: 639px)" srcSet="/designer/editor-phone.webp" width="780" height="1200" />
            <img
              src="/designer/editor.webp"
              srcSet="/designer/editor-1104.webp 1104w, /designer/editor.webp 2208w"
              sizes="(min-width: 1152px) 1104px, calc(100vw - 48px)"
              width="2208"
              height="1380"
              loading="lazy"
              decoding="async"
              alt="The designer open on a name keyring in a script typeface, a pet tag, a screw-top jar and lid, and a bolt and nut, with its list of typefaces open."
              className="block h-auto w-full"
            />
          </picture>
        </a>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <ul className="grid content-start gap-x-8 gap-y-6 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3.5">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-flame/15 text-flame ring-1 ring-flame/30">
                  <Icon size={19} />
                </span>
                <div>
                  <p className="font-display font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/60">{body}</p>
                </div>
              </li>
            ))}
          </ul>

          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-white/50">Or start from a ready-made</p>
            <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
              {STARTS.map((s) => (
                <li key={s.key}>
                  <a
                    href={`${EDITOR}?start=${s.key}`}
                    className="group block h-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/10 transition hover:bg-white/[0.08] hover:ring-flame"
                  >
                    <img src={s.image} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    <span className="flex items-center justify-between gap-1.5 px-2.5 py-2 text-[13px] font-semibold leading-tight sm:px-3 sm:py-2.5 sm:text-sm">
                      {s.title}
                      <ArrowRight size={15} className="hidden flex-none text-white/40 transition group-hover:text-flame sm:block" />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-white/55">
              Light-up signs, NFC business fobs and phone cases are still made in the classic designer:
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {CLASSIC.map(({ href, title, image, icon: Icon }) => (
                <li key={title}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-2 rounded-full bg-white/[0.04] py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-white/80 ring-1 ring-white/10 transition hover:bg-white/[0.08] hover:text-white"
                  >
                    {image ? (
                      <img src={image} alt="" loading="lazy" className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
                        <Icon size={15} />
                      </span>
                    )}
                    {title}
                    <ArrowUpRight size={14} className="text-white/45" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <details className="group mt-10 rounded-2xl bg-white/[0.03] ring-1 ring-white/10">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-display text-lg font-semibold">Free parametric CAD in your browser: a Shapr3D alternative for printable parts</span>
              <span className="block text-sm text-white/55">What it does, and what a full CAD app still does better</span>
            </span>
            <ChevronDown size={20} className="shrink-0 text-white/50 transition group-open:rotate-180" />
          </summary>
          <div className="overflow-x-auto border-t border-white/10">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead>
                <tr className="font-mono text-[11px] uppercase tracking-widest text-white/45">
                  <th className="px-5 py-3 font-medium sm:px-6" scope="col"><span className="sr-only">Feature</span></th>
                  <th className="px-3 py-3 font-medium text-flame" scope="col">Print Yours designer</th>
                  <th className="px-3 py-3 font-medium" scope="col">Shapr3D</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map(([label, ours, theirs]) => (
                  <tr key={label} className="border-t border-white/5 align-top">
                    <th scope="row" className="px-5 py-3 font-medium text-white/80 sm:px-6">{label}</th>
                    <td className="px-3 py-3 text-white/80"><Cell value={ours} /></td>
                    <td className="px-3 py-3 text-white/60"><Cell value={theirs} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-5 pb-5 pt-2 text-xs text-white/45 sm:px-6">
              Shapr3D is a trademark of Shapr3D Zrt., which isn't connected with Print Yours. Compared with its
              published features as of December 2026; for precise engineering CAD, it's the better tool.
            </p>
          </div>
        </details>

        <div
          id="design-quote"
          className="mt-14 scroll-mt-24 rounded-[2rem] bg-white/[0.03] p-5 ring-1 ring-white/10 sm:p-10"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-xl">
              <p className="eyebrow">Send your design</p>
              <h3 className="mt-3 text-2xl font-bold sm:text-3xl">Made something? Get it printed.</h3>
              <p className="mt-4 text-white/65">
                Press Get a quote in the designer and you'll have a fixed price within one business day.
                Made it in the classic designer or your own CAD? Send the STL or 3MF here instead.
              </p>
            </div>
            <a href="#quote" onClick={sendDesign} className="btn-outline-light self-start lg:self-auto">
              Send a file <ArrowRight size={18} />
            </a>
          </div>
          <ol className="mt-8 grid gap-5 sm:grid-cols-3">
            {STEPS.map(({ title, body }, i) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-flame/15 font-mono text-sm text-flame ring-1 ring-flame/40">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-white/55">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
