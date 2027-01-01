// What people ask to have made, one page each: /custom/<slug>/. Listed at the
// foot of the Custom page. Same shape as pages.js, and the same rules: prices
// from site.config.js, photos only of prints that were made (a picture from the
// designer says so in its description), and nothing we can't do.
import { estimate, pricing } from "../../site.config.js";
import { money, partPrice } from "./price.js";

const design = pricing.services.find((s) => s.key === "design").price;
const min = money(estimate.orderMinimum);
const size = estimate.maxSizeMm;
const bulk = [...estimate.bulk].reverse().map((b) => `${Math.round(b.off * 100)}% off from ${b.min} copies`).join(" and ");
const colour = `Black and white cost nothing extra. Each other colour adds $${estimate.materials.PLA.perColour} an order in PLA and $${estimate.materials.PETG.perColour} in PETG.`;
const thirty = partPrice(30);

export const customPages = [
  {
    path: "/custom/phone-cases/",
    title: "Custom 3D printed phone cases with your own picture or logo",
    h1: "Custom phone cases",
    description: `Custom phone cases 3D printed in Canada with a raised or flush picture, name or logo in up to four colours. Send your phone model and a picture. Orders from ${min}.`,
    lead: "A case made for your phone, with your picture, name or logo printed as part of it instead of stuck on top.",
    photos: ["dragon-phone-case.webp"],
    sections: [
      { h2: "What you can put on one", list: ["A crest, drawing or logo, raised so you can feel it or set flush.", "A name or a short line of text.", "Up to four colours, all printed together, so nothing peels off."], paras: ["The case in the photo is for an iPhone 15: a white shell with a raised red Welsh dragon and a red surround on the camera."] },
      { h2: "Which material", paras: ["TPU 95A bends, grips and soaks up knocks, so it's the one to pick for a case that will be dropped. PLA gives the cleanest picture but it's stiff, which suits a case that's more for looks. If you're not sure, say how rough you are on phones."] },
      { h2: "What to send", list: ["The exact phone, such as iPhone 15 or Galaxy S24. A Pro or Plus is a different size.", "Your picture. Simple shapes with clear edges work best; a photo of a face doesn't.", "The colours you want."] },
    ],
    faq: [
      { q: "Do you have a case for my phone?", a: "Send the model and I'll check. Many popular phones have a case model to start from. If yours doesn't, the case is drawn as a custom design." },
      { q: "Will MagSafe work through it?", a: "Not reliably through a thick printed back. Say so when you ask if you need it, and you'll get an honest answer before you pay." },
    ],
    related: ["/guides/logo-to-3d-print/", "/guides/pla-vs-petg-vs-tpu/", "/custom/keychains/"],
  },
  {
    path: "/custom/keycaps/",
    title: "Custom 3D printed keycaps, including ones that light up",
    h1: "Custom keycaps",
    description: "Custom 3D printed keycaps for keyboards and macro pads: your own symbols, words or logo, solid or see-through for a backlight. Printed in Vancouver, shipped across Canada.",
    lead: "Single keycaps or a small set, with the symbol you need, for a keyboard, a macro pad or a media controller.",
    photos: ["media-keys.webp"],
    sections: [
      { h2: "Made to glow", paras: ["The previous, play and next keys in the photo are white caps with dark symbols, on a media controller with a pink backlight. The light comes through the cap and the symbol stays dark, so you can read it at night.", "Translucent plastic lets more light through. White in a thin layer gives a softer glow."] },
      { h2: "What to send", list: ["The switch the cap fits. Most are the Cherry MX cross shape.", "The size of the key: 1u is an ordinary letter key, 2u is about a Backspace.", "The symbol, word or logo, and the colours.", "A photo of the keyboard, if you don't know the first two."] },
      { h2: "How fine can the symbol be?", paras: ["Small caps are a good reason to choose the 0.2 mm nozzle. It draws thinner lines than the standard 0.4 mm one, though it prints 4 to 5 times slower and costs more. Bold symbols come out fine on the standard nozzle."] },
    ],
    faq: [
      { q: "Do printed keycaps feel like the originals?", a: "They feel slightly textured, because they're built in thin layers. For keys you press all day, moulded caps are smoother. Printed ones shine for the special keys nobody sells." },
      { q: "Can I order only one?", a: `Yes. The smallest order is ${min}, which can hold several caps.` },
    ],
    related: ["/guides/0-2mm-vs-0-4mm-nozzle/", "/guides/logo-to-3d-print/", "/custom/game-pieces/"],
  },
  {
    path: "/custom/fridge-magnets/",
    title: "Custom 3D printed fridge magnets with your logo, house or design",
    h1: "Custom fridge magnets",
    description: "Custom fridge magnets 3D printed in up to four colours: logos, buildings, landscapes, pets and names, with a real magnet in the back. Made in Vancouver, shipped across Canada.",
    lead: "Magnets with real shape to them, printed in colour, with a strong little magnet set in the back. For a shop counter, a wedding, a town or your own fridge.",
    photos: ["tree-magnet-fridge.webp", { photo: "/work/shop/green-magnets-1.webp", alt: "Green and white 3D-printed fridge magnets: a camper van, a mountain with a forest, a typewriter, a phone and a pickle jar" }],
    sections: [
      { h2: "What makes a good magnet", list: ["One clear subject: a tree, a building, a boat, a dog.", "Two to four colours with strong contrast.", "About 40 to 80 mm across, big enough to read from across a kitchen.", "A name or place engraved in the back, if you like."] },
      { h2: "For shops, events and visitors", paras: [`Magnets are light, flat and easy to post, which makes them handy to sell or give away. A plate of them prints in one go, and the price for each comes down with more: ${bulk}.`, "Your own place works better than a stock picture. A lighthouse, a storefront or a ridge line people know will beat a generic souvenir."] },
      { h2: "Ready-made ones", paras: ["If you only want a few, the shop has little yellow ducks in sets of five or ten, each one less well behaved than the last."] },
    ],
    faq: [
      { q: "Are they safe for small children?", a: "No. Small magnets are dangerous if swallowed, so keep these out of reach of young children and pets." },
      { q: "Can you make one from a photo?", a: `Yes, if the subject is simple. It's drawn from your photo as a custom design, ${design} a design, and you see it before it prints.` },
    ],
    cta: { href: "/models/unhinged-ducks/", label: "See the duck magnets" },
    related: ["/work/pnw-tree-magnets/", "/shop/fridge-magnets/", "/custom/business-gifts/"],
  },
  {
    path: "/custom/keychains/",
    title: "Custom 3D printed keychains with a name or logo, one or hundreds",
    h1: "Custom keychains",
    description: `Custom keychains 3D printed with a name, logo or shape in up to four colours. No minimum quantity, ${bulk}. Made in Vancouver, shipped across Canada.`,
    lead: "Names, logos and odd shapes, printed in colour with the ring hole built in. Order one for a friend or a few hundred for an event.",
    photos: [{ photo: "/designer/keyring.webp", alt: "Design preview of a name keychain: white letters spelling Freddie on a green base with a ring" }, { photo: "/designer/nfc_fob.webp", alt: "Design preview of a black business key fob with a made-up name, company and phone number in white" }],
    sections: [
      { h2: "Kinds of keychain", list: ["A name with the letters joined into one solid shape.", "A logo, raised or set flush in a second colour.", "A key fob with your business name and number, with room for an NFC tag that opens your website when it's tapped.", "A small model: a tool, a boat, a dog, a building."] },
      { h2: "Make it yourself in a few minutes", paras: ["The free designer has a name keychain to start from. Type the name, pick from 48 typefaces, choose two colours and press Get a quote. There's nothing to install and no account."] },
      { h2: "Price", paras: [`Orders start at ${min}, and one keychain is small enough to come in at that, with room for a few more on the same order. After that, ${bulk}. ${colour}`] },
    ],
    faq: [
      { q: "Will it survive on a set of keys?", a: "PETG will take years of being dropped and sat on. PLA is fine for bag tags and light use. Thin letters are the weak spot, so names are joined on a solid base." },
      { q: "What do you need for a logo?", a: "An SVG, AI or PDF file is best. A clean PNG usually works too." },
    ],
    cta: { href: "/design/?start=keyring", label: "Design a name keychain" },
    related: ["/custom/pet-tags/", "/custom/business-gifts/", "/guides/logo-to-3d-print/"],
  },
  {
    path: "/custom/pet-tags/",
    title: "Custom 3D printed pet tags with a name and phone number",
    h1: "Custom pet tags",
    description: "Light, quiet 3D printed pet tags with your pet's name and your phone number, in two or more colours. Design one free in your browser. Shipped across Canada.",
    lead: "A light tag that doesn't jingle, with the name in a second colour that goes right into the plastic.",
    photos: [{ photo: "/designer/pet.webp", alt: "Design preview of an orange bone-shaped pet tag with the name Biscuit in grey" }],
    sections: [
      { h2: "Why printed", paras: ["The letters are inlaid, not painted, so the name can't rub off. Plastic is also lighter than metal, which suits cats and small dogs, and it doesn't clink against a bowl or a licence tag."] },
      { h2: "What to put on it", list: ["The name on the front, as big as it will go.", "Your phone number on the back.", "Bright colours that show up in grass: orange, yellow or white on black."] },
      { h2: "Material", paras: ["PETG is the right choice for a tag. It handles rain, sun and being chewed on a bit better than PLA. A dog that destroys toys will destroy this too, so keep the metal licence tag on as well."] },
    ],
    faq: [
      { q: "How do I make one?", a: "Open the free designer on the pet tag template, type the name, pick the colours and press Get a quote. Or send the name and number on the quote form." },
      { q: "How small can the phone number be?", a: "Digits should be at least 4 mm tall to print cleanly on the standard nozzle." },
    ],
    cta: { href: "/design/?start=pettag", label: "Design a pet tag" },
    related: ["/custom/keychains/", "/guides/pla-vs-petg-vs-tpu/", "/guides/3d-printed-gift-ideas/"],
  },
  {
    path: "/custom/business-gifts/",
    title: "Custom 3D printed business gifts and merch with your logo, Canada",
    h1: "Business gifts and merch",
    description: `Custom corporate gifts 3D printed in Canada: desk pieces, key holders, mascots, keychains and magnets with your logo in colour. No big minimum order, ${bulk}.`,
    lead: "Something a client will leave on the desk: a tool of your trade, your mascot or your building, with your logo printed into it.",
    photos: ["mascot-stand-plain.webp", "bucket-key-holder-plain.webp"],
    sections: [
      { h2: "Made for two contractors", paras: ["A painting company's dog became a phone stand with paint tools for hands, a pen cup and a tray for cards. An excavating company got a key holder shaped like a digger bucket, with the teeth as hooks. Their logos are taken out of these photos."] },
      { h2: "Ideas by trade", list: ["Builders and trades: tools, machines and hard hats that hold keys, pens or phones.", "Real estate: a small model of the house, or a key fob with your number.", "Shops and cafés: magnets, coasters and counter signs.", "Clubs and teams: crests, medals and bag tags."] },
      { h2: "Small numbers are fine", paras: [`Moulded merch usually needs hundreds of pieces to make sense. Printing has no mould to pay for, so five is as easy as fifty. ${bulk[0].toUpperCase() + bulk.slice(1)}. A new shape is a custom design at ${design}, paid once, and you keep the file.`] },
    ],
    faq: [
      { q: "Can I see one before ordering a batch?", a: "Yes. A custom design includes one test print and a round of changes before the rest are made." },
      { q: "Can you match our brand colour?", a: "Close, from the filament colours available. An exact Pantone match isn't possible, so you'll see which colours are nearest." },
    ],
    related: ["/work/mascot-phone-stand/", "/custom/keychains/", "/custom/small-batches/"],
  },
  {
    path: "/custom/relief-maps/",
    title: "Custom 3D relief maps of anywhere in Canada, printed in colour",
    h1: "Custom relief maps",
    description: "Custom 3D printed relief maps of a mountain, lake, trail, ski hill or hometown anywhere in Canada, from real elevation data, with water and land in colour.",
    lead: "Choose a place and have its real shape printed: the ridges you hiked, the lake at the cabin, the valley you grew up in.",
    photos: ["vancouver-mountains-2.webp", "vancouver-mountains-3.webp"],
    sections: [
      { h2: "Places that work well", list: ["Mountains, ski hills and fjords, where the land does the work.", "Lakes and coastlines, with the water in blue.", "A trail or bike route, drawn on as a line in its own colour.", "Cities, with buildings instead of hills."], paras: ["Flat land needs help. On the Prairies, heights can be stretched so river valleys and coulees show, and the map will say so."] },
      { h2: "Size", paras: [`One piece can be up to ${size} mm on a side. Bigger maps are made as tiles that fit together, like the nine-tile map of downtown Vancouver. A map around 150 to 200 mm across sits nicely on a desk or shelf.`] },
      { h2: "How to order", list: ["Send the place: a name, a map link or a screenshot with a box drawn on it.", "Say roughly how big, and whether it's for a wall or a shelf.", "Add a name or date for the edge if it's a gift."] },
    ],
    faq: [
      { q: "Is the terrain accurate?", a: "The shape comes from elevation data. Heights are often stretched a little so hills read well at a small size." },
      { q: "Can it be framed?", a: "One downtown Vancouver map was framed for a wall. Ask if you'd like that, and it goes in the quote." },
    ],
    related: ["/work/vancouver-relief-map/", "/work/downtown-vancouver-city-model/", "/custom/building-models/"],
  },
  {
    path: "/custom/building-models/",
    title: "3D printed architectural and building models in Canada",
    h1: "Building and site models",
    description: "3D printed architectural models of houses, buildings, sites and city blocks from your CAD file, plans or an address, in up to four colours. Shipped across Canada.",
    lead: "Models of a house, a building or a whole block, for a sales centre, a planning meeting, a client's desk or a gift.",
    photos: ["downtown-vancouver.webp", "vancouver-city-framed.webp"],
    sections: [
      { h2: "What I can work from", list: ["A 3D model from Revit, SketchUp, Rhino or similar, exported as STL, STEP or OBJ. This gives the best result.", "Drawings: floor plans and elevations with dimensions.", "An address. City blocks can be built from map data, which gives simple shapes at the right place and height, without windows or trim."] },
      { h2: "Scale and detail", paras: [`At 1:200, a 10 m wide house is 50 mm across and a door is about 10 mm tall. Railings and window bars thinner than 0.8 mm at model size won't print, so they get thickened or left off. One piece can be up to ${size} mm on a side, and larger sites are made in tiles.`] },
      { h2: "Colours", paras: ["White on its own looks clean and architectural. Up to four colours can mark what's new, what's existing, water and green space, all in one print with no painting."] },
    ],
    faq: [
      { q: "My model came from Revit and it's huge. Is that a problem?", a: "It's normal. Export only the outside, and check that walls are solid. Files that need repair are looked at first, and you'll hear if it adds anything to the price." },
      { q: "How much does one cost?", a: "It depends on the size and how ready the file is. Upload it for an instant estimate, then you get an exact price within one business day." },
    ],
    related: ["/work/downtown-vancouver-city-model/", "/custom/relief-maps/", "/guides/fix-stl-files/"],
  },
  {
    path: "/custom/prototypes/",
    title: "3D printed prototypes in Canada: test a part before you make it",
    h1: "Prototypes",
    description: `Prototype 3D printing in Canada for inventors, small companies and students: PLA, PETG and flexible TPU parts up to ${size} mm, with a price within one business day.`,
    lead: "Hold the part, check the fit, change it and print it again, before you spend money on tooling.",
    photos: ["ipad-holder-iris.webp"],
    sections: [
      { h2: "What a printed prototype can tell you", list: ["Whether it fits the thing it's meant to fit.", "How it feels in a hand.", "Whether clips, hinges and screw holes are in the right place.", "What a customer or investor thinks when they can pick it up."] },
      { h2: "What it can't", paras: ["Printed plastic isn't as strong as the same part moulded or machined, and it's weaker between layers. Use it to check shape and fit, and be careful reading strength tests. These are filament prints in PLA, PETG and TPU. For metal, nylon or resin you'll want an industrial service."] },
      { h2: "Going round again", paras: [`A 30 g part comes to about ${money(thirty.total)} in PLA, so trying three versions isn't a big decision. Send STEP if you have it, since it keeps exact sizes. If the idea is still a sketch, drawing it is a custom design at ${design}, with one test print and one round of fit changes included.`] },
    ],
    faq: [
      { q: "How close to size are the parts?", a: "Expect a few tenths of a millimetre on small features. For parts that slide or press together, leave about 0.2 to 0.3 mm of gap and test one." },
      { q: "Will you keep my idea private?", a: "Say so on the quote form, and I won't show photos of it." },
    ],
    related: ["/guides/how-strong-are-3d-prints/", "/custom/small-batches/", "/guides/what-file-to-send/"],
  },
  {
    path: "/custom/mounts-and-stands/",
    title: "Custom 3D printed mounts, brackets, holders and stands",
    h1: "Mounts, holders and stands",
    description: "Custom mounts, brackets, holders and stands 3D printed to fit your device, wall, bike or desk. Send a photo and measurements. Made in Vancouver, shipped across Canada.",
    lead: "For the thing that has nowhere to go: a stand, a bracket or a clip made to its exact size.",
    photos: ["unicycle-stand.webp", { photo: "/work/shop/zwift-1.webp", alt: "Black 3D-printed holder clipped to a Zwift Ride with a white Xbox controller sitting in it" }, "ipad-holder-iris.webp"],
    sections: [
      { h2: "Some I've made", list: ["A stand that keeps an electric unicycle upright on the floor.", "A clip that holds an Xbox controller in the middle of a Zwift Ride.", "An iPad holder with an iris inlaid in the back.", "Pegboard racks, bins and a shelf."] },
      { h2: "What to measure", list: ["The thing being held: width, depth, height and any buttons or ports to leave clear.", "Where it goes: wall, tube, shelf or desk, with the tube's diameter or the shelf's thickness.", "Roughly what it weighs."] },
      { h2: "Making it last", paras: ["PETG suits most mounts, because it bends before it breaks and handles a warm car or a sunny window better than PLA. Wall mounts get screw holes rather than relying on tape. Printed mounts aren't for anything that could hurt someone if it fell, such as a TV or a climbing hold."] },
    ],
    faq: [
      { q: "Is there a model for mine already?", a: "Often, yes. Search MakerWorld or Printables for your device and send the link. That skips the design fee." },
      { q: "What if it doesn't fit?", a: "A custom design includes one test print and one round of fit changes." },
    ],
    related: ["/guides/how-to-measure-a-part/", "/shop/storage-and-holders/", "/guides/how-strong-are-3d-prints/"],
  },
  {
    path: "/custom/game-pieces/",
    title: "Custom board game pieces, tokens and miniatures, 3D printed",
    h1: "Board game pieces and tokens",
    description: `Custom 3D printed board game pieces: pawns, tokens, tiles and inserts for a prototype, a lost piece or a small run. ${bulk[0].toUpperCase() + bulk.slice(1)}. Shipped across Canada.`,
    lead: "Pieces for a game you're inventing, replacements for the ones you've lost, or an upgrade for the ones you're tired of.",
    photos: [],
    sections: [
      { h2: "What I print for games", list: ["Pawns, meeples and tokens in player colours.", "Figures on coloured bases, so each player can tell theirs apart.", "Hex tiles, terrain and buildings.", "Box inserts and card trays sized to your box."] },
      { h2: "Designing a game?", paras: ["Print one set, play it, change it. When the pieces are right, a batch for playtesters or a small launch prints from the same files. A whole plate of small pieces goes through together, so the cost of each one drops quickly.", `${bulk[0].toUpperCase() + bulk.slice(1)}, and larger runs are quoted on their own.`] },
      { h2: "How much detail?", paras: ["Chunky pieces 20 mm and taller look good on the standard 0.4 mm nozzle. For small figures with faces and fingers, ask for the 0.2 mm nozzle. It's 4 to 5 times slower, so it suits a few hero pieces better than a hundred tokens. Resin miniatures are sharper still, and I don't print resin."] },
    ],
    faq: [
      { q: "Can you copy a piece from a game I own?", a: "A plain replacement for a lost piece is fine to ask about. I won't copy a publisher's characters or artwork." },
      { q: "Can each player's pieces be a different colour?", a: `Yes. ${colour}` },
    ],
    related: ["/guides/0-2mm-vs-0-4mm-nozzle/", "/custom/small-batches/", "/shop/toys-and-display/"],
  },
  {
    path: "/custom/signs/",
    title: "Custom 3D printed signs, nameplates and door numbers",
    h1: "Signs and nameplates",
    description: "Custom 3D printed signs, desk nameplates, door numbers and light-up signs, with raised or flush letters in up to four colours. Made in Vancouver, shipped across Canada.",
    lead: "Letters you can feel, in colours that go all the way through: for a desk, a door, a shop counter or a bike shed.",
    photos: [{ photo: "/designer/sign.webp", alt: "Design preview of a black light-up counter sign reading OPEN" }],
    sections: [
      { h2: "Kinds of sign", list: ["Desk nameplates, with a name and a title.", "Door and room signs.", "House and suite numbers.", "Counter signs, with a QR code that scans.", "Light-up signs, where see-through letters glow from behind."] },
      { h2: "Size and lettering", paras: [`A sign in one piece can be up to ${size} mm long. Longer words are made in sections or as separate letters. Keep letters at least 4 mm tall on the standard nozzle, and choose strong contrast: white on black reads from the farthest away.`] },
      { h2: "Outdoors", paras: ["PETG copes with rain and summer heat. Any plastic fades slowly in full sun, so for a sign that has to look new for ten years, metal is a better buy."] },
    ],
    faq: [
      { q: "Can I design it myself?", a: "Yes. The free designer has 48 typefaces, raised or inlaid, and the quote button sends it over with its colours." },
      { q: "Does a printed QR code really scan?", a: "Yes, when it's in a dark and a light colour with a plain border round it. About 30 mm or more across is a safe size." },
    ],
    cta: { href: "/design/", label: "Design a sign" },
    related: ["/guides/logo-to-3d-print/", "/guides/3d-prints-outdoors-and-in-cars/", "/custom/business-gifts/"],
  },
  {
    path: "/custom/small-batches/",
    title: "Small batch 3D printing in Canada: 10 to a few hundred parts",
    h1: "Small batches",
    description: `Short-run 3D printing in Canada for small businesses: 10 to a few hundred identical parts with no mould to pay for. ${bulk[0].toUpperCase() + bulk.slice(1)}.`,
    lead: "Ten, fifty or a few hundred of the same part, without paying for a mould.",
    photos: ["tree-magnets-plate.webp"],
    sections: [
      { h2: "When printing beats moulding", paras: ["An injection mould costs thousands of dollars before the first part comes out. Printing has almost no start-up cost, so it wins for short runs, for parts that are still changing, and for products you want to try selling first. Somewhere past a thousand simple parts, moulding usually becomes cheaper."] },
      { h2: "How the price works", list: [`${bulk[0].toUpperCase() + bulk.slice(1)}.`, `One setup charge of ${money(estimate.setupPerPart)} for each different file, however many copies.`, "Runs of a few hundred are quoted on their own."] },
      { h2: "Keeping them the same", paras: ["Every part comes from the same file, filament and settings. Ask for one first if you'd like to check it before the rest are made. If something's not right, it's reprinted for free."] },
    ],
    faq: [
      { q: "How long does a batch take?", a: "It depends on the hours each part needs. The time for your batch is in the quote, before you say yes." },
      { q: "Can I reorder later?", a: "Yes. Mention the earlier order when you ask." },
    ],
    related: ["/guides/when-not-to-3d-print/", "/custom/prototypes/", "/guides/3d-printing-cost-canada/"],
  },
].map((p) => ({ section: "custom", ...p }));
