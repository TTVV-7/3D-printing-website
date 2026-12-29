// The pickup-area landing pages, /3d-printing/<key>/: one per pickup spot in
// site.config.js, for people searching "3d printing burnaby" and the like.
// Each page has its own words about the area; everything else (services,
// prices, the quote form link) comes from site.config.js so it stays in step.
// vite.config.js reads this for each page's title, description and search
// data; src/area/AreaPage.jsx shows it.
import { site, estimate } from "../../site.config.js";

export const AREAS = {
  vancouver: {
    title: "3D printing in Vancouver: custom parts, prototypes and gifts",
    h1: "3D printing in Vancouver",
    description:
      "Custom 3D printing in Vancouver: replacement parts, prototypes, gifts and small batches, in up to four colours in one print. Free quote in one business day and free pickup in Mount Pleasant, or shipped.",
    lead:
      "A small 3D printing shop in Mount Pleasant. Send a file, a link or a photo of the broken part, get a quote within one business day, and pick it up free in Mount Pleasant or have it shipped.",
    where:
      "Pickup is in Mount Pleasant, an easy stop from downtown, East Van or anywhere along the Broadway corridor. The exact spot and a time come by email when your order is ready.",
    faq: [
      {
        q: "Where in Vancouver do I pick up?",
        a: "In Mount Pleasant. The exact spot isn't published: you get it by email, with a time, when your order is ready. Pickup is free.",
      },
    ],
  },
  burnaby: {
    title: "3D printing in Burnaby: custom parts and prototypes, free pickup",
    h1: "3D printing in Burnaby",
    description:
      "Custom 3D printing with free pickup in Burnaby, near BCIT and Deer Lake: replacement parts, prototypes, student projects and gifts, in up to four colours in one print. Free quote in one business day.",
    lead:
      "Custom 3D printing with free pickup in Burnaby, near BCIT and Deer Lake. Send a file, a link or a photo of what you need, get a quote within one business day, and collect it in Burnaby instead of crossing town.",
    where:
      "Burnaby pickup is near BCIT and Deer Lake, handy for students and anyone near Metrotown, Edmonds or the Canada Way corridor. It isn't available for every order, so choose Burnaby on the quote form and I'll confirm it with your quote. The exact spot and a time come by email when it's ready.",
    faq: [
      {
        q: "Where in Burnaby do I pick up?",
        a: "Near BCIT and Deer Lake. The exact spot isn't published: you get it by email, with a time, when your order is ready. Burnaby pickup isn't available for every order, so it's confirmed with your quote. If it can't go there, pickup in Vancouver or shipping still work.",
      },
      {
        q: "Can you print parts for a BCIT or school project?",
        a: "Yes. Prototypes, enclosures, mounts, brackets and models are a good fit. Send the STL or 3MF (or a link), say the deadline in the notes, and the quote will say whether it can be ready in time. Rush jobs under 48 hours are possible for 50% more.",
      },
    ],
  },
  "south-surrey": {
    title: "3D printing in South Surrey: custom parts and gifts, free pickup",
    h1: "3D printing in South Surrey",
    description:
      "Custom 3D printing with free pickup in South Surrey: replacement parts, prototypes, gifts and small batches, in up to four colours in one print. Free quote in one business day, or shipped anywhere in Canada.",
    lead:
      "Custom 3D printing with free pickup in South Surrey. Send a file, a link or a photo of the broken part, get a quote within one business day, and collect it south of the Fraser instead of driving into Vancouver.",
    where:
      "South Surrey pickup saves the trip into the city for anyone in South Surrey and nearby. It isn't available for every order, so choose South Surrey on the quote form and I'll confirm it with your quote. The exact spot and a time come by email when it's ready.",
    faq: [
      {
        q: "Where in South Surrey do I pick up?",
        a: "The exact spot isn't published: you get it by email, with a time, when your order is ready. South Surrey pickup isn't available for every order, so it's confirmed with your quote. If it can't go there, pickup in Vancouver or Burnaby, or shipping, still work.",
      },
    ],
  },
};

// Questions every area page shares, after its own.
export const COMMON_FAQ = [
  {
    q: "What can you 3D print?",
    a: `Replacement parts (knobs, clips, brackets, covers), prototypes, enclosures, Gridfinity storage, name keyrings, gifts and small production runs, up to ${estimate.maxSizeMm} mm on a side, in PLA, PETG or flexible TPU.`,
  },
  {
    q: "How much does it cost?",
    a: "Printing from your file starts at $10 an order, and most small parts land between $10 and $40. Up to four colours can go in one print: black and white cost nothing extra, and each other colour adds $1 an order in PLA, $2 in PETG or $5 in TPU. No model? Custom design is a flat $30, and printing is priced separately. Pickup is free; shipping is at cost.",
  },
  {
    q: "I don't have a 3D model. Can you still print it?",
    a: "Yes. Send photos and measurements (or the broken part) and I'll model it for a flat $30. Or design it yourself in the free designer on this site and send it straight for a quote.",
  },
  {
    q: "Can you ship instead?",
    a: "Yes, anywhere in Canada, at cost. The quote form shows a guide price and time for your postal code.",
  },
];

// The page's spot from site.config.js, with its area pages in the same order.
export const areaKeys = site.pickupSpots.map((s) => s.key).filter((k) => AREAS[k]);
export const areaPath = (key) => `/3d-printing/${key}/`;
export const spotFor = (key) => site.pickupSpots.find((s) => s.key === key);
export const faqFor = (key) => [...AREAS[key].faq, ...COMMON_FAQ];
