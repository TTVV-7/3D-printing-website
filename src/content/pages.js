// Guides (/guides/<slug>/) and project write-ups (/work/<slug>/): pages that
// say in plain words what Print Yours does, for people searching from anywhere
// in Canada and for answer engines (ChatGPT, Bing) that quote them.
//
// Each page is real: prices, times and shipping come from site.config.js so
// they stay true when those change, and project pages only use photos of
// prints that were actually made (src/work.js). Don't add copies of one page
// for many cities: search engines treat those as doorway pages.
//
// scripts/prerender.js writes one HTML file per page (from guides/index.html),
// vite.config.js lists them in the sitemap and llms.txt, and
// src/content/ContentPage.jsx shows them.
import { site, estimate, filamentTypes, pricing, quoteShipping, stickers } from "../../site.config.js";
import { shippingWords } from "../lib/quoteShipping.js";
import { customWork, work } from "../work.js";
import { customPages } from "./customPages.js";
import { moreGuides } from "./moreGuides.js";
import { money, partPrice } from "./price.js";
import { shopPages } from "./shopPages.js";

const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const pickup = list(site.pickupSpots.map((s) => s.name));

const ex = partPrice(50);
const exBig = partPrice(250);
const exPetg = partPrice(50, "PETG");
const { days, tiers } = quoteShipping;
const zoneName = Object.fromEntries(stickers.shipping.zones.map((z) => [z.key, z.name]));
zoneName.north ??= "the territories";
const varieties = (name) => filamentTypes.find((f) => f.name === name).varieties;
const photo = (file) => [...work, ...customWork].find((w) => w.photo === `/work/${file}`);

const when = (key) => `${days[key][0]} to ${days[key][1]} business days`;

export const contentPages = [
  // One page for the whole country. Not one per city: those are doorway pages.
  {
    path: "/3d-printing/canada/",
    section: "custom",
    title: "3D printing service in Canada: order online from any province",
    h1: "3D printing, shipped anywhere in Canada",
    description: `Order custom 3D prints online from anywhere in Canada. Upload a file or a photo, get a price in one business day, and have small parcels shipped for $${tiers[0].price} or $${tiers[1].price}.`,
    lead: "You don't need a print shop in your town. Send a file, a link or a photo from wherever you are, and the finished part comes to your door.",
    photos: ["media-keys.webp", "drying-rack-clips.webp"],
    sections: [
      {
        h2: "How it works from a distance",
        list: [
          "Send your file, link, photo or sketch on the quote form, with your postal code.",
          "See an instant estimate if it's an STL or 3MF. A person checks it, and you get an exact price within one business day.",
          "Say yes, and it's printed in Vancouver. Nothing is printed or charged before that.",
          "It's packed and shipped to you.",
        ],
      },
      {
        h2: "Time in the mail, by province",
        list: [
          `British Columbia: ${when("bc")}.`,
          `Alberta, Saskatchewan and Manitoba: ${when("prairies")}.`,
          `Ontario and Quebec: ${when("central")}.`,
          `New Brunswick, Nova Scotia, Prince Edward Island, and Newfoundland and Labrador: ${when("atlantic")}.`,
          `Yukon, the Northwest Territories and Nunavut: ${when("north")}.`,
        ],
        paras: ["These are rough guides, counted after printing. Remote addresses can take longer."],
      },
      {
        h2: "What it costs",
        paras: [
          `Printing starts at ${money(estimate.orderMinimum)} an order, and most small parts land between $10 and $40. Shipping is ${shippingWords}, the same to every province. Bigger parcels are quoted with your print.`,
          "Prices are in Canadian dollars. Parts are made in Canada, so there's no customs, duty or exchange rate to think about.",
        ],
      },
      {
        h2: "Getting the fit right without meeting",
        paras: [
          `Photos and a few measurements are enough for most parts. If yours has to be drawn from scratch, that's ${pricing.services.find((s) => s.key === "design").price} and includes one test print and one round of fit changes.`,
        ],
      },
    ],
    faq: [
      { q: "Do you ship to small towns and rural addresses?", a: "Yes, anywhere in Canada that gets mail. Put your postal code on the quote form to see the usual time in the mail." },
      { q: "Can I get it faster?", a: "Rush printing, under 48 hours, is 50% more. The mail still takes the times above, so put your deadline on the form and you'll hear whether it can be met." },
      { q: "What if the print isn't right?", a: "Send a photo. If the print isn't right, it's reprinted for free." },
    ],
    related: ["/guides/shipping-3d-prints-across-canada/", "/guides/3d-printing-cost-canada/", "/guides/what-file-to-send/"],
  },
  // ---------- Guides ----------
  {
    path: "/guides/3d-printing-cost-canada/",
    section: "guides",
    title: "How much does 3D printing cost in Canada? Real prices, worked out",
    h1: "How much does custom 3D printing cost in Canada?",
    description: `What a custom 3D print costs and why: filament from ${money(estimate.materials.PLA.perGram)}/g in PLA, printer time and one setup fee, with worked examples in Canadian dollars. Orders from ${money(estimate.orderMinimum)}.`,
    lead: "Most small printed parts cost between $10 and $40. Here is exactly how Print Yours works a price out, with examples you can check against the instant estimate on the quote form.",
    sections: [
      {
        h2: "What goes into the price",
        paras: [
          "Three things: the plastic, the time the printer is busy, and a few minutes of a person checking the file, slicing it and taking the part off the plate. Nothing else is hidden in it.",
        ],
        list: [
          `Filament: ${money(estimate.materials.PLA.perGram)} a gram for PLA, ${money(estimate.materials.PETG.perGram)} for PETG and ${money(estimate.materials.TPU.perGram)} for flexible TPU.`,
          `Printer time: ${money(estimate.machinePerHour)} an hour. Finer layers take longer, so they cost more.`,
          `Setup: ${money(estimate.setupPerPart)} for each different file, however many copies you order.`,
          `Smallest order: ${money(estimate.orderMinimum)}.`,
        ],
      },
      {
        h2: "Worked examples",
        paras: [
          `A 50 g part in PLA at standard 0.2 mm layers (about the size of a phone stand or a large key holder) takes roughly ${ex.hours.toFixed(1)} hours to print: ${money(ex.filament)} of filament, ${money(ex.machine)} of printer time and ${money(ex.setup)} setup, about ${money(ex.total)} in all.`,
          `The same part in PETG, which is tougher and handles heat and water better, comes to about ${money(exPetg.total)}.`,
          `A 250 g part, say a planter or a big enclosure, takes about ${exBig.hours.toFixed(0)} hours and comes to about ${money(exBig.total)}.`,
          `Ordering more copies brings the price down: ${[...estimate.bulk].reverse().map((b) => `${Math.round(b.off * 100)}% off from ${b.min}`).join(" and ")}.`,
        ],
      },
      {
        h2: "Getting your exact price",
        paras: [
          "Drop an STL or 3MF on the quote form and the instant estimate shows a price range straight away. Every request is then checked by a person, and you get the exact price within one business day. Nothing is printed until you say yes.",
          `Shipping is added if you want it posted anywhere in Canada (see the shipping guide). Pickup in ${pickup} is free.`,
        ],
      },
      {
        h2: "How this compares",
        paras: [
          "Big online print services aim at engineers and price per part with industrial machines, so small hobby parts often cost more there. Ordering from the US can add duty and a long wait at the border. A Canadian shop prints in Canada and ships in Canadian dollars with no duty.",
        ],
      },
    ],
    faq: [
      { q: "Is there a fee to get a quote?", a: "No. Quotes are free, and nothing is printed until you accept the price." },
      { q: "Why do two parts of the same size cost different amounts?", a: "Price follows weight and print time, not size alone. A hollow vase weighs far less than a solid block of the same size, and fine layers take longer than standard ones." },
      { q: "Do more colours cost more?", a: "The printers here have four toolheads, so a part in up to four colours prints in one go. Any extra cost for colours is shown in your quote before you pay." },
    ],
    related: ["/guides/pla-vs-petg-vs-tpu/", "/guides/shipping-3d-prints-across-canada/", "/guides/what-file-to-send/"],
  },
  {
    path: "/guides/pla-vs-petg-vs-tpu/",
    section: "guides",
    title: "PLA vs PETG vs TPU: which 3D printing material to choose",
    h1: "PLA, PETG or TPU: which material should you print in?",
    description: "A plain guide to the three main 3D printing filaments: what PLA, PETG and TPU are good for, where each fails, and the finishes available, from silk and glow-in-the-dark PLA to soft TPU.",
    lead: "Pick by where the part will live. PLA is right for most things indoors, PETG for anything that gets hot, wet or knocked about, and TPU when it needs to bend.",
    sections: [
      {
        h2: "PLA: the default for most prints",
        paras: [
          "PLA prints the sharpest detail and comes in the most colours and finishes. It is stiff and strong enough for brackets, organisers, figurines, gifts and display pieces. Its weak point is heat: it starts to soften around 55 to 60 °C, so a PLA part can sag in a car on a sunny day.",
        ],
        list: varieties("PLA").map((v) => `${v.name}: ${v.note}.`),
      },
      {
        h2: "PETG: tougher, and fine outdoors",
        paras: [
          "PETG bends a little before it breaks instead of snapping, shrugs off water and handles more heat than PLA. Use it for outdoor parts, things in a car, bathroom and kitchen fittings, clips that flex, and anything that takes knocks. Detail is very slightly softer than PLA.",
        ],
        list: varieties("PETG").map((v) => `${v.name}: ${v.note}.`),
      },
      {
        h2: "TPU: flexible, rubbery parts",
        paras: [
          "TPU is a flexible filament. It grips, squashes and springs back, which makes it right for phone cases, bumpers, feet, gaskets and straps. The number is its hardness: lower is softer.",
        ],
        list: varieties("TPU").map((v) => `${v.name}: ${v.note}.`),
      },
      {
        h2: "Quick picks",
        list: [
          "Replacement clip or bracket indoors: PLA, or PETG if it flexes when used.",
          "Anything in a car, outside or near a dishwasher: PETG.",
          "Gift, figurine or display piece: PLA, maybe silk or marble.",
          "Phone case or grip: TPU 95A.",
          "Lamp shade or light diffuser: translucent PLA or PETG.",
        ],
        paras: ["Not sure? Say what the part is for on the quote form and the right material is suggested with your quote."],
      },
    ],
    faq: [
      { q: "Do the different finishes cost more?", a: "No. Every variety costs the same as the plain filament, though some specialty ones may need ordering in." },
      { q: "Is PLA food safe?", a: "The plastic itself is used for food packaging, but printed parts have tiny layer gaps that can trap bacteria, so printed parts aren't recommended for repeated food contact." },
    ],
    related: ["/guides/3d-printing-cost-canada/", "/guides/multi-colour-3d-printing/", "/guides/3d-printing-replacement-parts/"],
  },
  {
    path: "/guides/multi-colour-3d-printing/",
    section: "guides",
    title: "Multi-colour 3D printing in up to four colours, printed in one piece",
    h1: "Multi-colour 3D printing",
    description: "How multi-colour 3D printing works on a four-toolhead printer: up to four colours in one print, logos and lettering inlaid flush, and colour painted right into the surface. Shipped across Canada.",
    lead: "Most prints come out in one colour. Print Yours prints on Snapmaker U1 printers with four toolheads, so a part can come off the printer in up to four colours, with no painting or gluing.",
    photos: ["predator-mask-side.webp", "good-kid-figurine.webp", "mascot-stand-plain.webp"],
    sections: [
      {
        h2: "How it works",
        paras: [
          "Each of the printer's four toolheads holds a different filament. As the printer builds the part layer by layer, it switches to whichever colour that spot needs. The colours are part of the plastic, so they don't chip or wear off like paint.",
          "Because the toolheads swap instead of purging one nozzle again and again, colour changes waste little filament and can go anywhere on the part, not only at certain heights.",
        ],
      },
      {
        h2: "What it's good for",
        list: [
          "Logos and lettering inlaid flush in a second colour: business gifts, signs, name tags and keyrings.",
          "Figurines and mascots in their real colours, straight off the printer.",
          "Maps and models: water, parks and buildings each in their own colour.",
          "Cosplay masks and props with camouflage or details printed into the surface.",
        ],
      },
      {
        h2: "Getting it right",
        paras: [
          "Send a 3MF with the colours already set (from Bambu Studio, OrcaSlicer, PrusaSlicer or the free designer), or an STL with a note saying what colour each part should be. Separate STL files for each colour work too.",
          "Small lettering reads best at least 1 mm tall in the raised direction, or set flush with a strong contrast like white on black.",
        ],
      },
    ],
    faq: [
      { q: "How many colours can one print have?", a: "Up to four in a single print. More colours are possible by printing parts separately and fitting them together." },
      { q: "Does multi-colour take longer?", a: "A little, since every colour change takes a few seconds. The quote includes it." },
    ],
    related: ["/work/mascot-phone-stand/", "/work/cosplay-masks/", "/guides/free-online-cad-for-3d-printing/"],
  },
  {
    path: "/guides/what-file-to-send/",
    section: "guides",
    title: "Which file to send for a 3D print: STL, 3MF, STEP, a link or a photo",
    h1: "What to send for a 3D print",
    description: "STL, 3MF, STEP, OBJ, a MakerWorld or Printables link, or just a photo and measurements: what each is, which works best, and what to do if you have no file at all.",
    lead: "You don't need to be a designer to order a print. A file is best, a link to a model works just as well, and a photo with a few measurements is enough to start.",
    sections: [
      {
        h2: "If you have a file",
        list: [
          "STL: the most common 3D printing file. It holds the shape only, in one colour.",
          "3MF: the newer format saved by Bambu Studio, OrcaSlicer and PrusaSlicer. It can hold colours, several parts and print settings, so it's best for multi-colour prints.",
          "STEP (.step or .stp): exported from CAD programs like Fusion, SolidWorks, Onshape and Shapr3D. It keeps exact curves and sizes.",
          "OBJ: common from 3D scanning and art programs. Fine to send.",
        ],
        paras: [`The quote form takes all of these, and also zip files, photos (including iPhone HEIC), PDF drawings and SVG or AI artwork for flat designs. Parts up to ${estimate.maxSizeMm} mm on each side print in one piece; bigger ones get split and joined.`],
      },
      {
        h2: "If you found it online",
        paras: [
          "Paste the link from MakerWorld, Printables, Thingiverse or Cults3D into the quote form's notes. Say which variant you want if the model has more than one.",
        ],
      },
      {
        h2: "If you have no file",
        paras: [
          "Take a couple of photos with a ruler or a coin beside the part, note the key measurements, and say what it's for. A replacement part can usually be drawn from that. Custom design work is quoted separately and kept small for simple parts.",
          "Or make it yourself in the free designer at printyours.ca/design: name keyrings, pet tags, stencils, Gridfinity bins and simple parts, with a button that sends it straight for a quote.",
        ],
      },
    ],
    links: [
      { href: site.social.makerworld, label: "Print Yours designs on MakerWorld" },
      { href: site.social.snapmaker, label: "Print Yours designs on Snapmaker Space" },
    ],
    related: ["/guides/free-online-cad-for-3d-printing/", "/guides/3d-printing-replacement-parts/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/guides/how-long-does-3d-printing-take/",
    section: "guides",
    title: "How long does 3D printing take? Print times and delivery across Canada",
    h1: "How long does a 3D print take?",
    description: "Typical print times for small and large parts, how long a custom order takes from quote to your door, and delivery times to each part of Canada.",
    lead: "Small parts print in an hour or two, big ones overnight. Most orders are ready within a few days of saying yes, then it's the trip to you.",
    sections: [
      {
        h2: "Print time",
        paras: [
          `At standard 0.2 mm layers the printers lay down roughly ${estimate.gramsPerHour["Standard 0.20mm"]} g of plastic an hour, so a 50 g part takes under two hours and a 250 g part most of a working day. Fine 0.12 mm layers look smoother but take nearly twice as long.`,
          "Long prints run overnight, so a big part doesn't usually add days.",
        ],
      },
      {
        h2: "From request to ready",
        list: [
          "Quote: within one business day of your request.",
          "Printing: usually within a few days of accepting the quote, sooner for small parts.",
          `Pickup: free in ${pickup}, with an email when it's ready.`,
        ],
      },
      {
        h2: "Delivery across Canada",
        paras: ["Tracked parcels leave from Vancouver. Typical business days in the mail once shipped:"],
        list: Object.entries(days).map(([k, [a, b]]) => `${zoneName[k]}: ${a} to ${b} days`),
      },
    ],
    related: ["/guides/shipping-3d-prints-across-canada/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/guides/shipping-3d-prints-across-canada/",
    section: "guides",
    title: "Shipping 3D prints anywhere in Canada: costs and delivery times",
    h1: "Shipping your prints anywhere in Canada",
    description: `Custom 3D prints shipped from Vancouver to anywhere in Canada: small parcels are $${tiers[0].price} or $${tiers[1].price}, no customs or duty. Free pickup in ${pickup}.`,
    lead: "Print Yours is in Vancouver, but you don't need to be. Prints go anywhere in Canada, priced in Canadian dollars with no customs or duty at the door.",
    sections: [
      {
        h2: "What shipping costs",
        list: [
          `Small parcels, anywhere in Canada: ${shippingWords}.`,
          "Bigger or heavier parcels: the exact amount goes in your quote, before you pay anything.",
        ],
      },
      {
        h2: "How long it takes",
        list: Object.entries(days).map(([k, [a, b]]) => `${zoneName[k]}: ${a} to ${b} business days in the mail`),
        paras: ["That's after printing, which is usually a few days from accepting your quote."],
      },
      {
        h2: "Packing",
        paras: [
          "Parts are wrapped and packed so they don't knock together. Delicate prints like thin vases and masks go in a box, never an envelope. If something arrives damaged, get in touch with a photo.",
        ],
      },
      {
        h2: "Or pick it up, free",
        paras: [`In Metro Vancouver, choose free pickup in ${pickup} on the quote form. The exact spot comes by email when your order is ready.`],
      },
    ],
    faq: [
      { q: "Do you ship outside Canada?", a: "For now, prints ship within Canada only." },
      { q: "Is there duty or customs?", a: "No. Prints are made in Vancouver and shipped within Canada, so there's nothing to pay at the door." },
    ],
    related: ["/guides/how-long-does-3d-printing-take/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/guides/3d-printing-replacement-parts/",
    section: "guides",
    title: "3D printing replacement parts: clips, knobs, brackets and covers",
    h1: "3D printing replacement parts",
    description: "Broken clip, knob, bracket or cover that nobody sells any more? How to get a replacement 3D printed from a photo and a few measurements, what materials last, and what it costs.",
    lead: "The plastic part that broke is often the one thing you can't buy on its own. A printed copy often costs less than replacing the whole thing, and takes a few days.",
    photos: ["drying-rack-clips.webp"],
    sections: [
      {
        h2: "What prints well",
        list: [
          "Clips, catches and latches on racks, blinds, appliances and furniture.",
          "Knobs, dials and caps.",
          "Brackets, spacers, feet and covers.",
          "Battery doors, cable guides and mounts.",
        ],
        paras: ["Parts under heavy load, near flames or in constant hot water are better left to the original material."],
      },
      {
        h2: "How to order one",
        list: [
          "Photograph the broken part from a few sides, with a ruler beside it.",
          "Measure the important sizes: hole spacing, thickness, the width where it clips on.",
          "Say what it's for, so the right material is used (PETG for anything that flexes or gets wet).",
          "Send it all on the quote form. If there's a model online already, add the link.",
        ],
      },
      {
        h2: "Example: drying rack clips",
        paras: [
          "A drying rack's clip cracked and the maker didn't sell spares. New clips were drawn from the cracked original and printed in purple, and they clip onto the posts like the old one.",
        ],
      },
    ],
    related: ["/guides/what-file-to-send/", "/guides/pla-vs-petg-vs-tpu/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/guides/free-online-cad-for-3d-printing/",
    section: "guides",
    title: "Free online CAD for 3D printing, in your browser, no account",
    h1: "Free online CAD for 3D printing",
    description: "A free parametric CAD that runs in your browser with no account: sketch with constraints, extrude, revolve, fillet, add text in 48 typefaces, use presets like Gridfinity bins, and export STL or 3MF.",
    lead: "Print Yours made a free 3D designer that runs in your browser, so you can draw a part, put a name on it or start from a template, then download it or send it for printing.",
    sections: [
      {
        h2: "What it does",
        list: [
          "Sketches with constraints, extrude, revolve, fillets and chamfers, patterns and mirror.",
          "Text in 48 typefaces: raised, engraved, or inlaid flush in a second colour.",
          "Presets: dowels, bolts and nuts, threaded holes, magnet pockets, screw-top jars, Gridfinity bins.",
          "Templates for name keyrings, pet tags and stencils.",
          "Up to four colours on one part, painted by face or by height.",
          "Import STL, 3MF and STEP. Export STL or 3MF.",
        ],
      },
      {
        h2: "How it compares",
        paras: [
          "Tinkercad is simple but has no real sketching. Fusion, Onshape and Shapr3D are powerful but need an account, and some need a subscription. This sits in between: real parametric tools, nothing to install, and no sign-up. Lofts, sweeps and STEP export aren't there yet.",
        ],
      },
      {
        h2: "From design to print",
        paras: [
          "When it's ready, Get a quote sends the design with its colours for a fixed price, printed in Vancouver and shipped anywhere in Canada. Or download it and print it yourself.",
        ],
      },
    ],
    compare: true, // the table in DesignerCompare.jsx
    cta: { href: "/design/", label: "Open the designer" },
    related: ["/guides/multi-colour-3d-printing/", "/guides/what-file-to-send/"],
  },

  // ---------- Projects ----------
  {
    path: "/work/vancouver-relief-map/",
    section: "work",
    title: "3D printed relief map of Vancouver and the North Shore mountains",
    h1: "Vancouver and North Shore relief map",
    description: "A 3D printed topographic relief map of Vancouver with the North Shore mountains raised and the water in blue, printed in colour in one piece. Custom relief maps of anywhere in Canada.",
    lead: "Vancouver's mountains, inlets and city, printed as a solid relief map: green peaks, blue water, and every ridge you can see from the city.",
    photos: ["vancouver-mountains-2.webp", "vancouver-mountains-3.webp", "vancouver-mountains-1.webp", "vancouver-mountains-4.webp"],
    video: "https://www.youtube.com/watch?v=pHTwqG2WMGA",
    sections: [
      {
        h2: "How it was made",
        paras: [
          "The terrain is built from elevation data, so every ridge sits where it really is. The water is printed in blue and the land in green in the same print, on a four-colour printer, so there's no painting.",
        ],
      },
      {
        h2: "Have one made",
        paras: [
          "Relief maps can be made of anywhere: a cabin's lake, a ski hill, a hometown, a trail you hiked. Send the area and a size on the quote form. They make good gifts and office pieces, and ship anywhere in Canada.",
        ],
      },
    ],
    related: ["/work/downtown-vancouver-city-model/", "/guides/multi-colour-3d-printing/"],
  },
  {
    path: "/work/downtown-vancouver-city-model/",
    section: "work",
    title: "3D printed city model of downtown Vancouver",
    h1: "Downtown Vancouver city model",
    description: "A 3D printed model of downtown Vancouver: white towers on a grey street grid with green parks, as a display piece and as a framed wall map. Custom city and building models, shipped across Canada.",
    lead: "Downtown Vancouver's towers, streets and parks printed as a display model, and as a framed piece for the wall.",
    photos: ["downtown-vancouver.webp", "vancouver-city-framed.webp"],
    sections: [
      {
        h2: "How it was made",
        paras: [
          "Building shapes and heights come from map data. The towers print in white, the streets in grey and the parks in green, all in one go. A second version was made as a framed piece for the wall.",
        ],
      },
      {
        h2: "Building and site models",
        paras: [
          "The same method works for a single building, a development site or a whole neighbourhood: useful for real estate, architects, presentations and gifts. Send an address or plans and a size on the quote form.",
        ],
      },
    ],
    related: ["/work/vancouver-relief-map/", "/guides/multi-colour-3d-printing/"],
  },
  {
    path: "/work/cosplay-masks/",
    section: "work",
    title: "3D printed cosplay masks in multiple colours",
    h1: "Multi-colour cosplay masks",
    description: "Wearable 3D printed cosplay masks with colour printed into the surface: camouflage, faceplates and toothy grins straight off the printer, no painting. Custom masks and props shipped across Canada.",
    lead: "Masks that come off the printer already coloured: camouflage spots, contrasting faceplates and teeth printed into the plastic instead of painted on.",
    photos: ["predator-mask.webp", "predator-mask-side.webp", "grin-mask.webp", "mask.webp"],
    sections: [
      {
        h2: "Printed in colour",
        paras: [
          "Each mask prints in up to four colours at once, so details like weathering spots, cheek vents and teeth are part of the plastic and won't chip off like paint.",
        ],
      },
      {
        h2: "Have one made",
        paras: [
          "Send a model you've bought or found (a link is fine), your head measurements and the colours you want. PLA is light and stiff for masks; PETG is tougher if it'll be knocked around at a convention.",
        ],
      },
    ],
    related: ["/guides/multi-colour-3d-printing/", "/guides/pla-vs-petg-vs-tpu/"],
  },
  {
    path: "/work/pnw-tree-magnets/",
    section: "work",
    title: "3D printed Pacific Northwest tree magnets",
    h1: "Pacific Northwest tree magnets",
    description: "Multi-colour 3D printed fridge magnets of West Coast trees: spruce, fir, maple, madrone and hemlock, printed in greens and browns on one plate. Designed in Vancouver, shipped across Canada.",
    lead: "Spruces, firs, maples, madrones and drooping hemlocks: a set of West Coast trees as fridge magnets, printed in greens and browns.",
    photos: ["tree-magnets-plate.webp", "tree-magnet-fridge.webp"],
    sections: [
      {
        h2: "Designed and printed here",
        paras: [
          "Each tree is its own design, with the trunk and foliage in different colours. A whole set prints together on one plate, then a magnet goes in the back.",
        ],
      },
      {
        h2: "Order a set",
        paras: [
          "The trees are in the shop, where you can pick your colours and see the price. Custom magnets with a logo, a building or a name are quoted on the quote form.",
        ],
      },
    ],
    cta: { href: "/models/", label: "See them in the shop" },
    links: [{ href: "https://makerworld.com/en/models/3907154", label: "Free print files on MakerWorld" }],
    related: ["/guides/multi-colour-3d-printing/", "/work/pocket-capybaras/"],
  },
  {
    path: "/work/mascot-phone-stand/",
    section: "work",
    title: "Custom 3D printed mascot phone stand for a business",
    h1: "A mascot phone stand for a business",
    description: "A business's dog mascot 3D printed in full colour as a desk phone stand with a pen cup and card tray: a custom branded gift printed in one piece. Corporate gifts across Canada.",
    lead: "A business's dog mascot, in its hard hat and t-shirt, turned into a desk piece that holds a phone, pens and business cards. The customer's logo is taken out of the photos.",
    photos: ["mascot-stand-plain.webp", "mascot-stand-in-use-plain.webp", "mascot-supports-plain.webp"],
    sections: [
      {
        h2: "What was made",
        paras: [
          "The mascot holds a phone either way up in its paint scrapers, on a branded base with a pen cup and a card tray. It printed in orange, white and black in one go, then the support structures you can see in the last photo were cleaned off.",
        ],
      },
      {
        h2: "Branded gifts and merch",
        paras: [
          "Mascots, logo keyrings, name plates and desk pieces make gifts clients keep. Send a logo or a mascot drawing and a quantity on the quote form; ordering 10 or more brings the price down.",
        ],
      },
    ],
    related: ["/guides/multi-colour-3d-printing/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/work/pocket-capybaras/",
    section: "work",
    title: "3D printed pocket capybara fidgets, printed in place",
    h1: "Pocket capybaras",
    description: "Print-in-place capybara fidgets: jointed bodies that wiggle, with an orange on each head, printed in one piece with no assembly.",
    lead: "Small jointed capybaras that wiggle in your hand, each with an orange on its head. They print in one piece with the joints already moving.",
    photos: ["pocket-capybaras.webp", "pocket-capybara-in-hand.webp", "pocket-capybara-head.webp"],
    sections: [
      {
        h2: "Printed in place",
        paras: [
          "The joints print with a small gap between them, so the body comes off the plate already moving. Nothing is glued or snapped together.",
        ],
      },
      {
        h2: "Fidgets, gifts and party favours",
        paras: ["Flexi animals and fidgets are in the shop in your choice of colours, and they print well in batches for party favours and teacher gifts."],
      },
    ],
    cta: { href: "/models/", label: "See the shop" },
    related: ["/work/pnw-tree-magnets/", "/guides/3d-printing-cost-canada/"],
  },
  ...moreGuides,
  ...customPages,
  ...shopPages,
].map((p) => ({ ...p, photos: (p.photos || []).map((f) => (typeof f === "string" ? photo(f) : f)).filter(Boolean) }));

// The two hub pages that list them.
export const hubs = {
  "/guides/": {
    title: "3D printing guides: costs, materials, files and shipping in Canada",
    h1: "3D printing guides",
    description: "Plain answers about custom 3D printing in Canada: what it costs, which material to choose, which file to send, how long it takes and shipping anywhere in the country.",
    lead: "Straight answers to the questions people ask before ordering a print.",
    section: "guides",
  },
  "/work/": {
    title: "3D printing projects: maps, city models, masks, gifts and parts",
    h1: "Things we've printed",
    description: "Custom 3D printing projects from Print Yours in Vancouver, shipped across Canada: relief maps, city models, cosplay masks, business mascots, magnets and fidgets, with how each was made.",
    lead: "A few of the prints that have come off the printers, and how they were made.",
    section: "work",
  },
};

export const contentPaths = [...Object.keys(hubs), ...contentPages.map((p) => p.path)];
export const pageFor = (path) => contentPages.find((p) => p.path === path);
