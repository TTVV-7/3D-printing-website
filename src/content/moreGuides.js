// The second set of guides, /guides/<slug>/. Same shape and rules as pages.js.
import { estimate, pricing } from "../../site.config.js";
import { money, partPrice } from "./price.js";

const design = pricing.services.find((s) => s.key === "design").price;
const size = estimate.maxSizeMm;
const inches = (size / 25.4).toFixed(1);
const standard = partPrice(20);
const fine = partPrice(20, "PLA", "Fine detail 0.2mm nozzle");
const bulk = [...estimate.bulk].reverse().map((b) => `${Math.round(b.off * 100)}% off from ${b.min}`).join(" and ");

export const moreGuides = [
  {
    path: "/guides/0-2mm-vs-0-4mm-nozzle/",
    title: "0.2 mm vs 0.4 mm nozzle: which one does your 3D print need?",
    h1: "0.2 mm or 0.4 mm nozzle?",
    description: "When a 0.2 mm nozzle is worth it for a 3D print and when the standard 0.4 mm one is better: detail, strength, time and price compared with a worked example.",
    lead: "The nozzle decides how thin a line the printer can draw. Most parts want the standard 0.4 mm. Tiny detail wants the 0.2 mm, and pays for it in time.",
    photos: ["tree-magnets-plate.webp"],
    sections: [
      { h2: "Pick 0.4 mm for", list: ["Brackets, holders, bins and anything that has to be strong. Wider lines bond better.", "Anything bigger than your palm.", "Flexible TPU, which only prints on the standard nozzle here.", "Batches, where time matters."] },
      { h2: "Pick 0.2 mm for", list: ["Lettering under about 4 mm tall.", "Small figures with faces, fingers or fur.", "Thin lines in a logo or a map.", "Small magnets, pins and keycaps seen from close up."] },
      { h2: "What it does to the price", paras: [`The fine nozzle prints 4 to 5 times slower. A 20 g piece takes about ${standard.hours.toFixed(1)} hours on the standard nozzle and comes to about ${money(standard.total)}. On the fine nozzle it takes about ${fine.hours.toFixed(1)} hours and comes to about ${money(fine.total)}. Something the size of a coin comes to the ${money(estimate.orderMinimum)} minimum either way.`] },
      { h2: "It isn't the same as layer height", paras: ["Layer height is how thick each slice is, and it controls how smooth slopes look. Nozzle size controls the detail you see from above, like letters and thin walls. You can have fine layers on a standard nozzle, and that's often enough."] },
    ],
    faq: [
      { q: "What if I'm not sure?", a: "Leave it on standard. If your file has detail that would be lost, you'll be told before anything is printed." },
      { q: "Can one part use both?", a: "Not usefully in one print. If only the nameplate is tiny, it can be printed on its own and fitted in." },
    ],
    related: ["/guides/3d-print-surface-finish/", "/custom/keycaps/", "/guides/3d-printing-cost-canada/"],
  },
  {
    path: "/guides/biggest-3d-print-size/",
    title: `How big can you 3D print? Up to ${size} mm in one piece, more in parts`,
    h1: "How big can a 3D print be?",
    description: `The largest single part Print Yours can 3D print is ${size} x ${size} x ${size} mm (${inches} inches). How bigger things are split, joined and priced.`,
    lead: `One piece can be up to ${size} mm, or ${inches} inches, in each direction. Bigger things are printed in sections and joined.`,
    photos: ["downtown-vancouver.webp"],
    sections: [
      { h2: "Getting more out of one piece", paras: [`A long thin part can lie corner to corner. On a ${size} mm plate that gives you up to about ${Math.floor((size * Math.SQRT2) / 10) * 10 - 20} mm, if the part is narrow.`] },
      { h2: "How bigger things are split", list: ["Along a line you won't notice: a seam, a corner or a colour change.", "With pegs, dovetails or screws so the pieces line up.", "As tiles, for maps and floors. The downtown Vancouver model is nine tiles."] },
      { h2: "Does big cost a lot?", paras: ["Price follows plastic and hours. Doubling a shape in every direction gives it eight times the volume, so the cost climbs fast. If the size is for looks, ask what it would cost at three quarters. Most of the inside is a sparse pattern and mostly air, so large parts are lighter than they look."] },
    ],
    faq: [
      { q: "Are glued joints weak?", a: "A good glued joint in PLA is about as strong as the plastic round it. PETG is harder to glue, so it's better joined with screws or clips." },
      { q: "Can I change the size of a model I found?", a: "Yes, say the size you want. Scaling changes everything, though, so screw holes and clips won't fit any more unless they're redrawn." },
    ],
    related: ["/custom/building-models/", "/guides/3d-printing-cost-canada/", "/guides/how-long-does-3d-printing-take/"],
  },
  {
    path: "/guides/how-strong-are-3d-prints/",
    title: "How strong are 3D prints? Walls, infill, direction and material",
    h1: "How strong are 3D prints?",
    description: "What makes a 3D printed part strong or weak: the direction it's printed, wall thickness, infill and material, with simple rules for hooks, brackets and clips.",
    lead: "Strong enough for hooks, brackets, clips and tools, if they're printed the right way up. Direction matters more than anything else.",
    photos: [{ photo: "/work/shop/pegboard-1.webp", alt: "3D-printed pegboard racks, bins and a shelf holding tools on a wall" }],
    sections: [
      { h2: "Direction comes first", paras: ["A print is a stack of layers, and it's weakest between them, like wood splitting along the grain. A hook printed lying on its side is much harder to snap than the same hook printed standing up. If you say which way the load pulls, the part gets turned to suit."] },
      { h2: "Walls beat infill", paras: ["The inside of a print is usually a sparse pattern at about 15%. Raising that helps less than people expect, because bending is carried by the outside. Adding a wall or two, or making the part 1 mm thicker, does more for less plastic."] },
      { h2: "Material", list: ["PLA is stiff and takes a surprising load, then snaps. It slowly sags if it's loaded for months or gets warm.", "PETG gives before it breaks, so it's better for clips and anything that gets knocked.", "TPU bends instead of breaking."] },
      { h2: "Simple rules for your design", list: ["Round the inside corners. Sharp ones are where cracks start.", "Make walls at least 1.2 mm, and 3 mm or more where it carries weight.", "Put screws through the part rather than into its edge."] },
    ],
    faq: [
      { q: "How much weight will my part hold?", a: "Nobody can promise a number without testing that part. Load it slowly with more than it will ever carry, somewhere safe, before you trust it." },
      { q: "What shouldn't be printed?", a: "Anything that protects a life: climbing gear, car brakes and steering, child seats, or a hook over someone's head." },
    ],
    related: ["/guides/pla-vs-petg-vs-tpu/", "/custom/mounts-and-stands/", "/guides/when-not-to-3d-print/"],
  },
  {
    path: "/guides/3d-print-surface-finish/",
    title: "What do 3D prints look and feel like? Layer lines and finishes",
    h1: "What a 3D print looks and feels like",
    description: "What to expect from the surface of a 3D print: layer lines, layer heights, the marks supports leave, and which filaments hide lines best.",
    lead: "Up close you can see fine lines, like the grooves on a record. From arm's length most people don't notice. Here's how to make them show less.",
    photos: ["art-vase.webp"],
    sections: [
      { h2: "Layer heights", list: ["0.28 mm, draft: visible lines, quickest. For test fits.", "0.20 mm, standard: right for most things.", "0.12 mm, fine: smoother curves, nearly twice the time.", "0.08 mm, extra fine: for small rounded shapes you'll look at closely."] },
      { h2: "Filaments that hide lines", paras: ["Matte PLA is the best at it, since there's no shine to catch the edge of each layer. Marble hides them in the speckle. Silk looks rich but its shine shows every line, so it suits flowing shapes like vases."] },
      { h2: "The bottom, the top and the supports", paras: ["The face on the print bed comes out flat and even. Parts that hang in the air need temporary supports underneath, and those leave a rougher patch when they're snapped off. A good design or a better angle often avoids them. Say which side will be seen and that side gets the best of it."] },
    ],
    faq: [
      { q: "Do you sand or paint prints?", a: "Supports are taken off, but prints aren't sanded or painted. Colours are printed in. PLA sands and paints well if you want to finish one yourself." },
      { q: "Is it as smooth as a bought plastic part?", a: "No. Moulded plastic is smoother. A print has a slight texture, and for many gifts and gadgets that's part of the look." },
    ],
    related: ["/guides/0-2mm-vs-0-4mm-nozzle/", "/guides/pla-vs-petg-vs-tpu/", "/guides/multi-colour-3d-printing/"],
  },
  {
    path: "/guides/3d-prints-outdoors-and-in-cars/",
    title: "Can 3D prints go outside or in a hot car? Sun, heat, rain, cold",
    h1: "3D prints outdoors and in cars",
    description: "Which 3D printed parts survive Canadian weather and a hot car: PLA, PETG and TPU compared for summer heat, sun, rain and winter cold.",
    lead: "Yes, in the right plastic. PETG handles a Canadian summer and winter. PLA belongs indoors.",
    photos: [],
    sections: [
      { h2: "Heat", paras: ["PLA starts to soften at about 55 to 60 °C. A dashboard in July goes past that, and a PLA phone mount will droop by the afternoon. PETG holds its shape to about 75 to 80 °C, which covers most of a car, though a dark part right against the windshield is still a risk."] },
      { h2: "Sun and rain", paras: ["Rain does nothing to either plastic. Sun fades colours over the seasons and slowly makes plastic brittle. PETG lasts longer than PLA, and thicker parts last longer than thin ones. Expect a few good years outside, not decades."] },
      { h2: "Cold", paras: ["In deep winter plastic gets less forgiving. PLA can crack from a knock at minus 20. PETG copes better, and TPU stays bendy, so choose those for things you'll grab with gloves on."] },
      { h2: "Quick picks", list: ["Garden labels, hose clips and bird feeders: PETG.", "Car phone mount or trim clip: PETG, in a light colour.", "Bike or stroller parts: PETG, with TPU where it touches the frame.", "Holiday decorations up for a month: PLA is fine."] },
    ],
    faq: [
      { q: "What about ASA or ABS?", a: "Those are the usual plastics for years in full sun. They aren't on the list here, so if you need one, an industrial print service is a better fit." },
      { q: "Can I leave a PLA print in a parked car?", a: "Not in summer. Even a gift bag on the back seat can get hot enough to warp it." },
    ],
    related: ["/guides/pla-vs-petg-vs-tpu/", "/guides/how-strong-are-3d-prints/", "/custom/signs/"],
  },
  {
    path: "/guides/are-3d-prints-food-safe/",
    title: "Are 3D prints food safe? Cookie cutters, cups, coasters, bins",
    h1: "Are 3D prints food safe?",
    description: "A straight answer on food-safe 3D printing: why printed cups and plates are a bad idea, what's fine for brief contact, and which kitchen things print well.",
    lead: "Treat them as not food safe. They're fine near food, not for eating off or drinking from.",
    photos: [{ photo: "/work/shop/coasters-2.webp", alt: "3D-printed coaster with a flying saucer on it, in a black holder" }],
    sections: [
      { h2: "The trouble is the surface", paras: ["PLA and PETG as raw plastics are used in food packaging. But a print has thousands of tiny grooves between its layers, and those hold food and moisture where a sponge can't reach. The dyes in a filament and the printer's own parts aren't certified for food either. Dishwashers are too hot for PLA, so you can't sterilise it that way."] },
      { h2: "Fine", list: ["Coasters, napkin holders, spice racks and drawer dividers.", "Holders for things in packets.", "Clips for bags.", "Cake toppers, on a food-safe pick or with paper underneath."] },
      { h2: "Use once, or not at all", list: ["Cookie cutters touch dough for a second. Many people print them. Wash by hand, and don't keep one for years.", "Cups, plates, bowls, cutlery and baby things: buy glass, steel or certified plastic."] },
    ],
    faq: [
      { q: "Does a coating fix it?", a: "Some coatings are rated for food, but only when applied exactly as directed, and they chip. I don't sell prints as food safe." },
      { q: "Can a printed vase hold water?", a: "Some do and some weep slowly. Use dried stems, or put a glass tube inside." },
    ],
    related: ["/guides/pla-vs-petg-vs-tpu/", "/shop/home-and-desk/", "/guides/when-not-to-3d-print/"],
  },
  {
    path: "/guides/how-to-measure-a-part/",
    title: "How to measure a broken part so it can be 3D printed",
    h1: "How to measure a part for 3D printing",
    description: "How to photograph and measure a broken or missing part so someone can draw and 3D print a replacement: which sizes matter, how to use calipers, and what to send.",
    lead: "Ten minutes with a ruler or calipers saves a round of test prints. Here's what to write down.",
    photos: ["drying-rack-clips.webp"],
    sections: [
      { h2: "Take the photos first", list: ["Straight on from the front, the side and the top, from a step back with some zoom. Close-up photos bend the shape.", "One with a ruler lying flat beside the part, at the same height.", "One of where it goes, so its job is clear."] },
      { h2: "Then measure what has to fit", list: ["Holes: the diameter, and the distance between their centres.", "Shafts and tubes: the diameter, in two places.", "Slots and clips: the width of the gap and how deep it goes.", "Overall length, width and thickness."], paras: ["Write measurements on a printed photo or a rough sketch. Millimetres are easiest. A $20 pair of digital calipers is much better than a ruler for anything that clips or slides."] },
      { h2: "If it's in pieces", paras: ["Put the pieces together with tape, take the photos and say where the crack was. That's usually the spot to make thicker. If only part of it is left, measure the thing it fits onto."] },
      { h2: "What happens next", paras: [`The part is drawn from your numbers for ${design}, which includes one test print and one round of fit changes. You keep the file, so the next one costs only the printing.`] },
    ],
    faq: [
      { q: "Can I send you the part instead?", a: "Ask on the quote form. For odd curves, having the part in hand is the surest way." },
      { q: "Would a phone scan work?", a: "It helps with the overall shape, but phone scans are often a millimetre or two off. Send the key measurements as well." },
    ],
    related: ["/guides/3d-printing-replacement-parts/", "/custom/mounts-and-stands/", "/guides/what-file-to-send/"],
  },
  {
    path: "/guides/find-3d-models-to-print/",
    title: "Where to find 3D models to print, and which ones a shop can print",
    h1: "Where to find 3D models to print",
    description: "The best sites for free and paid 3D models to print, how to tell if a model will print well, and what the licence means when you ask a shop to print it.",
    lead: "Millions of models are free to download. Send the link and you skip the design fee. Check the licence first.",
    photos: ["pocket-capybaras.webp"],
    sections: [
      { h2: "Good places to look", list: ["MakerWorld: big, busy, and full of multi-colour models.", "Printables: well organised, with lots of useful household parts.", "Thingiverse: the oldest, good for brackets and spares for older things.", "Cults3D and MyMiniFactory: more paid models, figures and art."] },
      { h2: "Signs a model will print well", list: ["Photos of real prints, not only computer pictures.", "Comments and makes from other people.", "A flat side to sit on, and not much hanging in the air.", "The size is written down."] },
      { h2: "About licences", paras: ["Each model has a licence on its page. Some, like CC BY, let anyone print and sell it as long as the designer is named. Many say non-commercial or personal use only, which means you can print it yourself, but a shop charging you to print it may not be allowed. Some designers sell a commercial licence or say yes when asked.", "Characters from films, games and sports teams belong to someone even when the file is free. If there's a problem with your link, you'll hear before you pay."] },
    ],
    faq: [
      { q: "Can I send only a link?", a: "Yes. Paste it on the quote form, with the size and colours you'd like." },
      { q: "What if nothing fits?", a: `Draw it yourself in the free designer, or have it drawn for ${design}.` },
    ],
    related: ["/guides/what-file-to-send/", "/guides/fix-stl-files/", "/guides/free-online-cad-for-3d-printing/"],
  },
  {
    path: "/guides/fix-stl-files/",
    title: "STL file problems: wrong size, holes, thin walls, and how to fix them",
    h1: "Fixing problems in an STL file",
    description: "Why an STL comes out the wrong size, won't slice or has missing walls, and how to fix it free: units, holes in the mesh, thin walls and loose pieces.",
    lead: "Most files print as they are. When one doesn't, it's nearly always one of these four things.",
    photos: [],
    sections: [
      { h2: "It's tiny, or enormous", paras: ["An STL doesn't record its units. A part drawn in inches and read as millimetres comes out 25.4 times too small, and one drawn in metres comes out 1,000 times too small. Set the export to millimetres, or say the real size and it can be scaled."] },
      { h2: "It has holes in it", paras: ["The surface has to be closed, like a balloon. Gaps confuse the slicer, which may fill something it shouldn't or skip a wall. Bambu Studio, OrcaSlicer and PrusaSlicer warn you about this and can repair many files. Models made for games and pictures are the worst for it."] },
      { h2: "Walls are too thin", paras: ["Anything thinner than about 0.8 mm may vanish on a standard nozzle. This happens a lot when a building or a vehicle is shrunk to desk size. Thicken those parts, or use the 0.2 mm nozzle for walls down to about 0.4 mm."] },
      { h2: "Pieces overlap or float", paras: ["Parts that only touch at an edge will fall apart. Push them into each other a little and join them (union) before you export. Then look at the sliced preview and scroll through the layers. If you can see it there, it will print."] },
    ],
    faq: [
      { q: "Will you check my file?", a: "Yes, every file is looked at before it's priced. If it needs more than a quick fix, you're told the cost first." },
      { q: "Is 3MF better than STL?", a: "Yes, if you have the choice. It keeps units and colours, so the first problem on this page can't happen." },
    ],
    related: ["/guides/what-file-to-send/", "/guides/find-3d-models-to-print/", "/custom/building-models/"],
  },
  {
    path: "/guides/logo-to-3d-print/",
    title: "How to turn a logo or drawing into a 3D print",
    h1: "Turning a logo or drawing into a 3D print",
    description: "What makes a logo 3D print well: file types, smallest letters and lines, raised or flush colour, and how to do it yourself free in a browser.",
    lead: "If it has clear shapes and a few flat colours, it will print. Gradients and fine lines need simplifying first.",
    photos: ["ipad-holder-iris.webp", "dragon-phone-case.webp"],
    sections: [
      { h2: "The best file to send", list: ["SVG, AI or PDF: shapes with exact edges. Ask whoever made the logo.", "PNG on a plain background, at least 1,000 pixels wide: usually fine.", "A phone photo of a drawing: fine for simple line art in dark pen, straight on, in good light."] },
      { h2: "Smallest sizes on the standard nozzle", list: ["Letters: 4 mm tall.", "Lines and gaps: 0.8 mm wide.", "Smaller than that, ask for the 0.2 mm nozzle, or make the whole thing bigger."] },
      { h2: "Raised, engraved or flush", paras: ["Raised letters catch the light and feel good, and suit cases and signs. Flush colour is set level with the surface, so nothing can catch or chip, and suits coasters, tags and desk pieces. Engraving needs only one colour and looks quiet."] },
      { h2: "Colours", paras: ["Up to four in one print. A logo with a gradient gets turned into two or three flat steps, or one solid colour, which often looks better anyway."] },
    ],
    faq: [
      { q: "Can I do this myself?", a: "Yes. The free designer adds text in 48 typefaces, raised or inlaid, and the quote form lets you place a picture on a model you upload." },
      { q: "Can you print any logo?", a: "Your own, or one you have permission to use. I don't print other companies' logos without it." },
    ],
    related: ["/custom/business-gifts/", "/custom/keychains/", "/guides/multi-colour-3d-printing/"],
  },
  {
    path: "/guides/3d-printed-gift-ideas/",
    title: "3D printed gift ideas that people keep, made in Canada",
    h1: "3D printed gift ideas",
    description: "Gift ideas that only make sense 3D printed: a map of a place they love, a name in their colours, a part for their hobby. With rough lead times for Canada.",
    lead: "The good ones are about the person: their place, their dog, their hobby, the thing they complain about.",
    photos: ["vancouver-mountains-2.webp", "tree-magnet-fridge.webp"],
    sections: [
      { h2: "For someone who loves a place", list: ["A relief map of a mountain, lake or trail.", "A model of their city or their street.", "Magnets of the trees that grow there."] },
      { h2: "For someone with a hobby", list: ["A stand or wall hook for the exact thing they own.", "A holder that clips onto the indoor bike.", "Custom keycaps, or pieces for their favourite game night."] },
      { h2: "For the desk", list: ["A phone stand of the family dog, or something close to it.", "Coasters in a set with a holder.", "A fidget that wiggles."] },
      { h2: "Small and quick", list: ["A name keychain or pet tag, which you can design yourself in a few minutes.", "A capybara with an orange on its head."] },
      { h2: "Leave enough time", paras: ["Something designed from scratch needs time for the drawing, a test print and changes, so ask a few weeks ahead. Then add the days in the mail. Put the date you need it on the quote form."] },
    ],
    faq: [
      { q: "Can you ship it straight to them?", a: "Yes, anywhere in Canada. Say it's a gift when you order." },
      { q: "What's the least I can spend?", a: `Custom orders start at ${money(estimate.orderMinimum)}, and several things in the shop are about that.` },
    ],
    cta: { href: "/models/", label: "See the shop" },
    related: ["/custom/relief-maps/", "/shop/fridge-magnets/", "/custom/pet-tags/"],
  },
  {
    path: "/guides/when-not-to-3d-print/",
    title: "When not to 3D print something: cheaper and better alternatives",
    h1: "When not to 3D print it",
    description: "An honest list of when 3D printing is the wrong choice: large flat panels, thousands of parts, high heat, clear windows and safety gear, and what to use instead.",
    lead: "Printing is good at odd shapes in small numbers. For these, something else is cheaper or safer.",
    photos: [],
    sections: [
      { h2: "Use something else for", list: ["Flat sheets: laser-cut acrylic or plywood is quicker and cheaper.", "Thousands of the same part: injection moulding, once the mould is paid off.", "Clear windows: a print can be see-through like frosted glass, never like a window.", "Anything near a stove, an engine or boiling water: metal, or a high-heat plastic.", "Tight-fitting bearings and gears that run all day: machined metal or nylon.", "Safety gear: buy it certified."] },
      { h2: "Check it isn't already for sale", paras: ["If a hardware store has the clip for two dollars, buy it. Printing pays off when the part is discontinued, sold only as a whole assembly, or needs to be a size nobody makes."] },
      { h2: "Where printing wins", list: ["One to a few hundred of something.", "Shapes with curves, hollows or a name on them.", "Parts that will change after you've tried the first one.", "Several colours in one piece."], paras: [`For repeats, ${bulk} copies.`] },
    ],
    faq: [
      { q: "Will you tell me if printing is a bad idea?", a: "Yes. If your part would be better made another way, the reply to your quote request will say so." },
      { q: "Is 3D printing cheaper than buying?", a: "Rarely, for something a factory already makes. It's cheaper than having one custom part made any other way." },
    ],
    related: ["/custom/small-batches/", "/guides/how-strong-are-3d-prints/", "/guides/3d-printing-cost-canada/"],
  },
].map((p) => ({ section: "guides", ...p }));
