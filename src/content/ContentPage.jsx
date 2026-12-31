import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Shorts } from "../components/Shorts.jsx";
import { DesignerCompare } from "./DesignerCompare.jsx";
import { priceLabel, profile } from "../models/profile.js";
import { contentPages, hubs, pageFor } from "./pages.js";

// A guide (/guides/<slug>/), a project (/work/<slug>/), something we make
// (/custom/<slug>/), a shop category (/shop/<slug>/) or one of the two lists
// (/guides/, /work/). The words are in pages.js.
const POINTS = ["Free quote in 1 business day", "Up to 4 colours in one print", "Shipped anywhere in Canada"];
const label = { guides: "Guide", work: "Project", custom: "Custom", shop: "Shop" };
const models = (p) => (p.models || []).map((id) => profile.find((m) => m.id === id));

function Hero({ eyebrow, h1, lead, cta }) {
  return (
    <section className="bg-ink pb-14 pt-28 text-white sm:pb-16 sm:pt-36">
      <div className="container-page">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-[1.05] sm:text-5xl">{h1}</h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">{lead}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href="/#quote" className="btn-primary">
            Get a free quote <ArrowRight size={18} />
          </a>
          <a href={cta?.href || "/design/"} className="btn-outline-light">
            <Sparkles size={18} className="text-flame" /> {cta?.label || "Design your own"}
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
  );
}

function Card({ p }) {
  const pic = p.photos[0] || (p.image && { photo: p.image, alt: "" });
  return (
    <a href={p.path} className="group block overflow-hidden rounded-2xl border border-ink/10 bg-white transition hover:border-flame/50">
      {pic && <img src={pic.photo} alt={pic.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" style={pic.focus ? { objectPosition: pic.focus } : undefined} />}
      <div className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-flame">{label[p.section]}</p>
        <h3 className="mt-1 text-lg font-bold group-hover:text-flame">{p.h1}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink/65">{p.lead}</p>
      </div>
    </a>
  );
}

function Hub({ hub }) {
  const items = contentPages.filter((p) => p.section === hub.section);
  const other = hub.section === "guides" ? "/work/" : "/guides/";
  return (
    <>
      <Hero eyebrow="Print Yours" h1={hub.h1} lead={hub.lead} />
      <section className="bg-paper py-14 sm:py-20">
        <div className="container-page">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <Card key={p.path} p={p} />
            ))}
          </div>
          <p className="mt-10 text-ink/70">
            Also see <a className="font-semibold text-flame underline" href={other}>{hubs[other].h1.toLowerCase()}</a>.
          </p>
        </div>
      </section>
      {hub.section === "work" && <Shorts />}
    </>
  );
}

// A shop category's models, each to its own page.
function Models({ items }) {
  return (
    <ul className="mb-12 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
      {items.map((m) => (
        <li key={m.id}>
          <a href={`/models/${m.id}/`} className="group block">
            <img src={m.preview} alt={m.search || m.name} loading="lazy" className="aspect-square w-full rounded-xl bg-white object-cover" />
            <span className="mt-2.5 block font-medium leading-snug group-hover:underline">{m.name}</span>
            <span className="mt-0.5 block text-sm text-ink/65">{priceLabel(m)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function Article({ p }) {
  const related = (p.related || []).map(pageFor).filter(Boolean);
  return (
    <>
      <Hero eyebrow={label[p.section]} h1={p.h1} lead={p.lead} cta={p.cta} />
      <section className="bg-paper py-14 sm:py-20">
        <div className="container-page grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
          <article className="min-w-0 max-w-2xl">
            {p.photos.length > 0 && (
              <div className={`mb-10 grid gap-2 ${p.photos.length > 1 ? "grid-cols-2" : ""}`}>
                {p.photos.map((ph) => (
                  <img key={ph.photo} src={ph.photo} alt={ph.alt} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" style={ph.focus ? { objectPosition: ph.focus } : undefined} />
                ))}
              </div>
            )}
            {p.models && <Models items={models(p)} />}
            {p.sections.map((s) => (
              <div key={s.h2} className="mb-10">
                <h2 className="text-2xl font-bold sm:text-3xl">{s.h2}</h2>
                {(s.paras || []).map((t) => (
                  <p key={t} className="mt-4 leading-relaxed text-ink/75">{t}</p>
                ))}
                {s.list && (
                  <ul className="mt-4 space-y-2 text-ink/75">
                    {s.list.map((t) => (
                      <li key={t} className="flex gap-2">
                        <Check size={18} className="mt-0.5 shrink-0 text-flame" /> <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {p.compare && <DesignerCompare />}
            {p.links && (
              <ul className="mb-10 space-y-2">
                {p.links.filter((l) => l.href).map((l) => (
                  <li key={l.href}>
                    <a className="font-semibold text-flame underline" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                  </li>
                ))}
              </ul>
            )}
            {p.video && (
              <p className="mb-10">
                <a className="font-semibold text-flame underline" href={p.video} target="_blank" rel="noreferrer">Watch it on YouTube</a>
              </p>
            )}
            {p.faq && (
              <div className="mb-10">
                <h2 className="text-2xl font-bold sm:text-3xl">Questions</h2>
                <dl className="mt-4 space-y-5">
                  {p.faq.map((f) => (
                    <div key={f.q}>
                      <dt className="font-semibold">{f.q}</dt>
                      <dd className="mt-1 leading-relaxed text-ink/75">{f.a}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="rounded-2xl bg-ink p-6 text-white">
              <h2 className="text-xl font-bold">Have something printed</h2>
              <p className="mt-2 text-white/70">Send a file, a link or a photo. You get an exact price within one business day, and it's shipped anywhere in Canada or picked up free in Metro Vancouver.</p>
              <a href="/#quote" className="btn-primary mt-5 inline-flex">
                Get a free quote <ArrowRight size={18} />
              </a>
            </div>
          </article>
          <aside className="space-y-4 self-start">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink/50">Read next</p>
            {related.map((r) => (
              <Card key={r.path} p={r} />
            ))}
            <p className="text-sm">
              <a className="font-semibold text-flame underline" href="/custom/">Custom</a> · <a className="font-semibold text-flame underline" href="/models/">Shop</a> · <a className="font-semibold text-flame underline" href="/guides/">All guides</a> · <a className="font-semibold text-flame underline" href="/work/">All projects</a>
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}

export function ContentPage({ path }) {
  if (hubs[path]) return <Hub hub={hubs[path]} />;
  const p = pageFor(path);
  return p ? <Article p={p} /> : null;
}
