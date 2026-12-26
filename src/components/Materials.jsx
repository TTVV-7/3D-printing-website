import { Layers, Ruler, Clock, MapPin, ChevronDown } from "lucide-react";
import { personalise, filamentTypes, estimate } from "../../site.config.js";

// Customer-facing claims. Max part size is the Snapmaker U1's build volume
// (estimate.maxSizeMm in site.config.js); varieties are filamentTypes there.
const S = estimate.maxSizeMm;
const SPECS = [
  { icon: Ruler, label: "Max part size", value: `${S} × ${S} × ${S} mm` },
  { icon: Layers, label: "Layer height", value: "0.08 – 0.28 mm or adaptive" },
  { icon: Clock, label: "Turnaround", value: "Most jobs 3–5 days" },
  { icon: MapPin, label: "Delivery", value: "Pickup in Vancouver, Burnaby or South Surrey, or shipped" },
];

const MATERIALS = [
  { name: "PLA", best: "Display pieces, prototypes, indoor parts", strength: 2, heat: 1, flex: 1, finish: 3 },
  { name: "PETG", best: "Functional parts, outdoor use, anything near water", strength: 3, heat: 2, flex: 2, finish: 2 },
  { name: "TPU", best: "Gaskets, bumpers, grips, phone cases", strength: 2, heat: 2, flex: 3, finish: 1 },
];

function Meter({ value, label }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`${label}: ${value} of 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-2 w-5 rounded-full ${i <= value ? "bg-flame" : "bg-ink/10"}`} />
      ))}
    </span>
  );
}

const METERS = [
  ["strength", "Strength", "Strength"],
  ["heat", "Heat", "Heat resistance"],
  ["flex", "Flex", "Flexibility"],
  ["finish", "Finish", "Surface finish"],
];

export function Materials() {
  return (
    <section id="materials" className="bg-paper-dark py-16 sm:py-24 layer-lines-dark">
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="eyebrow">Materials & specs</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Almost any colour. Up to {personalise.maxColours} in one print.</h2>
            <p className="mt-4 text-ink/65">
              If a filament comes in that colour, I can print it. Multi-colour parts come off the
              printer finished, with no painting or gluing. Black and white are free, and each other colour adds $1 to the order ($2 in PETG, $5 in TPU). Pick the
              colours in your quote, or tell me what the part has to do and I'll recommend a material.
            </p>

            <p className="mt-6 font-mono text-[11px] uppercase tracking-widest text-ink/45">Always on the shelf</p>
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Filament colours in stock">
              {personalise.filaments.map((f) => (
                <li key={f.key} className="flex items-center gap-2 rounded-full bg-white/70 py-1 pl-1 pr-3 text-sm">
                  <span className="h-6 w-6 rounded-full ring-1 ring-ink/15" style={{ background: f.hex }} aria-hidden="true" />
                  {f.name}
                </li>
              ))}
              <li className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm font-medium ring-1 ring-flame/30">
                <span className="h-6 w-6 rounded-full bg-[conic-gradient(#dc2626,#facc15,#16a34a,#06b6d4,#2563eb,#a855f7,#ec4899,#dc2626)] ring-1 ring-ink/15" aria-hidden="true" />
                Any other colour, just ask
              </li>
            </ul>

            <dl className="mt-6 flex flex-wrap gap-2 lg:mt-8 lg:grid lg:grid-cols-2 lg:gap-3">
              {SPECS.map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-sm lg:block lg:rounded-2xl lg:p-4"
                >
                  <dt className="flex items-center gap-1.5 text-ink/50 lg:text-xs">
                    <Icon size={13} />
                    <span className="sr-only lg:not-sr-only">{label}</span>
                  </dt>
                  <dd className="font-medium leading-snug lg:mt-1 lg:font-display lg:font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-col gap-4 self-start">
          <div className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
            <p className="font-display text-lg font-semibold">More than plain plastic</p>
            <p className="text-sm text-ink/55">
              Each material comes in finishes and grades, at the same price as the plain version. Name
              the one you want in your quote. Specialty filament can add a day or two if I order it in.
            </p>
            <div className="mt-5 grid gap-5 md:grid-cols-3 md:gap-6">
              {filamentTypes.map((t) => (
                <div key={t.name}>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-ink/45">
                    {t.name}{t.name === "TPU" ? " · by stiffness" : ""}
                  </p>
                  <ul className="mt-2 space-y-2.5">
                    {t.varieties.map((v) => (
                      <li key={v.name} className="flex gap-2.5">
                        <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full ring-1 ring-ink/15" style={{ background: v.swatch }} aria-hidden="true" />
                        <span className="text-sm leading-snug">
                          <span className="font-medium">{v.name}</span>
                          <span className="block text-ink/55">{v.note}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <details className="group rounded-3xl bg-white ring-1 ring-ink/5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="block font-display text-lg font-semibold">Compare materials</span>
                <span className="block text-sm text-ink/55">Strength, heat, flex and finish for each filament</span>
              </span>
              <ChevronDown size={20} className="shrink-0 text-ink/50 transition group-open:rotate-180" />
            </summary>
            <div className="border-t border-ink/10">
          {/* Phones: one card per material, all four meters visible. */}
          <ul className="grid gap-3 p-4 sm:grid-cols-2 md:hidden">
            {MATERIALS.map((m) => (
              <li key={m.name} className="rounded-2xl bg-paper p-4 ring-1 ring-ink/5">
                <p className="font-display text-lg font-semibold">{m.name}</p>
                <p className="mt-0.5 text-sm text-ink/55">{m.best}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                  {METERS.map(([key, label, long]) => (
                    <div key={key} className="flex items-center justify-between gap-2">
                      <dt className="font-mono text-[11px] uppercase tracking-widest text-ink/45">{label}</dt>
                      <dd><Meter value={m[key]} label={long} /></dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 font-mono text-[11px] uppercase tracking-widest text-ink/45">
                  <th className="px-6 py-4 font-medium">Material</th>
                  {METERS.map(([key, label]) => (
                    <th key={key} className="px-3 py-4 font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATERIALS.map((m) => (
                  <tr key={m.name} className="border-b border-ink/5 last:border-0 align-top">
                    <td className="px-6 py-5">
                      <p className="font-display text-lg font-semibold">{m.name}</p>
                      <p className="mt-0.5 text-ink/55">{m.best}</p>
                    </td>
                    {METERS.map(([key, , long]) => (
                      <td key={key} className="px-3 py-6"><Meter value={m[key]} label={long} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
            </div>
          </details>
          </div>
        </div>
      </div>
    </section>
  );
}
