import { renderToString } from "react-dom/server";
import { App } from "./App.jsx";
import { Page as Stickers } from "./stickers/Page.jsx";
import { Page as Bike } from "./bike/Page.jsx";
import { Page as Models } from "./models/Page.jsx";
import { Page as Custom } from "./custom/Page.jsx";
import { Page as Gridfinity } from "./gridfinity/Page.jsx";
import { Page as Area } from "./area/Page.jsx";
import { areaKeys } from "./area/areas.js";
import { Page as Content } from "./content/Page.jsx";
import { contentPages, hubs, pageFor } from "./content/pages.js";

// Used only at build time by scripts/prerender.js: each page's HTML file
// (in dist/) and what to render into it.
export const pages = {
  "index.html": App,
  "stickers/index.html": Stickers,
  "bike/index.html": Bike,
  "models/index.html": Models,
  "custom/index.html": Custom,
  "gridfinity/index.html": Gridfinity,
  // One pickup-area page per spot: /3d-printing/<key>/.
  ...Object.fromEntries(areaKeys.map((k) => [`3d-printing/${k}/index.html`, () => <Area area={k} />])),
  "guides/index.html": () => <Content path="/guides/" />,
};

// Guide and project pages: no HTML file of their own; scripts/prerender.js
// writes each from guides/index.html, with these words for its head.
export const copies = [hubs["/work/"] && { path: "/work/", ...hubs["/work/"] }, ...contentPages].map((p) => ({
  file: `${p.path.slice(1)}index.html`,
  path: p.path,
  title: p.title,
  description: p.description,
  h1: p.h1,
  image: p.photos?.[0]?.photo || p.image,
  section: p.section,
  models: p.models,
  article: !!pageFor(p.path),
  faq: p.faq,
  render: () => renderToString(<Content path={p.path} />),
}));
export const guidesHub = hubs["/guides/"];

export function render(file) {
  const Page = pages[file];
  return renderToString(<Page />);
}
