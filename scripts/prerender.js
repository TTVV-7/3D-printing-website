// Bakes each rendered page into its dist/ HTML file so search engines and
// link previews see the real content instead of an empty <div id="root">.
// The browser then hydrates it (see src/main.jsx and src/*/main.jsx).
// Guide and project pages (src/content/pages.js) have no HTML file of their
// own: each is written here from the built guides list page, with its own head.
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { site } from "../site.config.js";

const { pages, render, copies, guidesHub } = await import("../dist-ssr/entry-server.js");
const url = site.url.replace(/\/$/, "");

const guidesFile = new URL("../dist/guides/index.html", import.meta.url);
const template = await readFile(guidesFile, "utf8");

for (const name of Object.keys(pages)) {
  const file = new URL(`../dist/${name}`, import.meta.url);
  const html = await readFile(file, "utf8");
  await writeFile(file, html.replace('<div id="root"></div>', `<div id="root">${render(name)}</div>`));
  console.log(`prerendered dist/${name}`);
}

// What each kind of page sits under, for the breadcrumbs.
const parents = { guides: ["Guides", "/guides/"], work: ["Projects", "/work/"], custom: ["Custom 3D printing", "/custom/"], shop: ["Shop", "/models/"] };

const attr = (v) => v.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
for (const p of copies) {
  const page = `${url}${p.path}`;
  const image = p.image ? `${url}${p.image}` : `${url}/og-image.jpg`;
  const data = [
    p.article && p.section === "custom" && {
      "@context": "https://schema.org",
      "@type": "Service",
      name: p.h1,
      serviceType: "3D printing",
      description: p.description,
      url: page,
      image,
      provider: { "@id": `${url}/#business` },
      areaServed: { "@type": "Country", name: "Canada" },
    },
    p.article && p.section === "shop" && {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: p.h1,
      description: p.description,
      url: page,
      mainEntity: { "@type": "ItemList", itemListElement: p.models.map((id, i) => ({ "@type": "ListItem", position: i + 1, url: `${url}/models/${id}/` })) },
    },
    p.article && ["guides", "work"].includes(p.section) && {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: p.h1,
      description: p.description,
      url: page,
      image,
      inLanguage: "en-CA",
      author: { "@id": `${url}/#business` },
      publisher: { "@id": `${url}/#business` },
    },
    p.faq && {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: p.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: site.name, item: `${url}/` },
        ...(p.article ? [{ "@type": "ListItem", position: 2, name: parents[p.section][0], item: `${url}${parents[p.section][1]}` }] : []),
        { "@type": "ListItem", position: p.article ? 3 : 2, name: p.h1, item: page },
      ],
    },
  ].filter(Boolean);
  const html = template
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
    .replaceAll(attr(guidesHub.title), attr(p.title))
    .replaceAll(attr(guidesHub.description), attr(p.description))
    .replaceAll(`<h1>${attr(guidesHub.h1)}</h1>`, `<h1>${attr(p.h1)}</h1>`)
    .replaceAll(`${url}/guides/"`, `${page}"`)
    .replaceAll(`${url}/og-image.jpg"`, `${image}"`)
    .replace(/<div id="root">[\s\S]*<\/div>(\s*<noscript>)/, (_, gap) => `<div id="root">${p.render()}</div>${gap}`)
    .replace("</head>", () => `  ${ld(data)}\n  </head>`);
  const dir = new URL(`../dist/${p.path.slice(1)}`, import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL("index.html", dir), html);
  console.log(`wrote dist/${p.file}`);
}
await rm(new URL("../dist-ssr", import.meta.url), { recursive: true, force: true });
