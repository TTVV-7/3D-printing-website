import { renderToString } from "react-dom/server";
import { App } from "./App.jsx";
import { Page as Stickers } from "./stickers/Page.jsx";
import { Page as Bike } from "./bike/Page.jsx";
import { Page as Models } from "./models/Page.jsx";
import { Page as Gridfinity } from "./gridfinity/Page.jsx";
import { Page as Area } from "./area/Page.jsx";
import { areaKeys } from "./area/areas.js";

// Used only at build time by scripts/prerender.js: each page's HTML file
// (in dist/) and what to render into it.
export const pages = {
  "index.html": App,
  "stickers/index.html": Stickers,
  "bike/index.html": Bike,
  "models/index.html": Models,
  "gridfinity/index.html": Gridfinity,
  // One pickup-area page per spot: /3d-printing/<key>/.
  ...Object.fromEntries(areaKeys.map((k) => [`3d-printing/${k}/index.html`, () => <Area area={k} />])),
};

export function render(file) {
  const Page = pages[file];
  return renderToString(<Page />);
}
