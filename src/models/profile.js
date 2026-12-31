// What the shop (/models/) shows: the models Tom has published on MakerWorld and
// Snapmaker Space, newest first, with photos of the real prints. When a model
// goes up there, add it at the top here.
//
//   id         its page address, /models/<id>/ (don't change one that's live)
//   collection the filter it sits under
//   about      the first sentence is also its description in search results
//   photos     real prints (paths in public/); the first is the cover
//   price      CAD for one, in the colours in the photo; leave out for "Ask for a price".
//              DRAFT prices: the slicer's grams and hours from MakerWorld through
//              the quote form's rates (`estimate` in site.config.js), plus colours.
//   makerworld its MakerWorld model number; `snapmaker` its Snapmaker Space page
//   file, mb   optional 3D view, as in catalog.js
export const MAKERWORLD = "https://makerworld.com/en/models/";

// The filters, in the order they're shown. /models/?category=<slug> opens one.
const MAGNETS = "Fridge magnets";
const HOME = "Home & desk";
const STORAGE = "Storage & holders";
const FUN = "Toys & display";
export const CATEGORIES = [
  { slug: "magnets", name: MAGNETS },
  { slug: "home", name: HOME },
  { slug: "storage", name: STORAGE },
  { slug: "toys", name: FUN },
];

export const profile = [
  {
    id: "unhinged-ducks", name: "Unhinged little ducks", collection: MAGNETS, search: "Funny duck fridge magnets, set of 8",
    about: "Eight tiny yellow ducks, and only one of them is behaving. The rest include a screaming duck, a two-headed duck, a melting duck and one in a pointy hat. They are 14 to 28 mm tall, with a magnet in the base for the fridge.",
    photos: ["/work/shop/ducks-1.webp", "/work/shop/ducks-2.webp", "/work/shop/ducks-3.webp"], price: 15, makerworld: 3977524,
  },
  {
    id: "world-drive-coasters", name: "World Drive coasters with skyline holder", collection: HOME, search: "3D printed coaster set with holder",
    about: "Four drink coasters with a flush four-colour picture on the front, a message on the back and a skyline holder that keeps them stacked. The designs are a highway truck, a tugboat, a moon rover and a flying saucer. Each is 100 mm across. PLA can soften under a very hot mug, so ask for PETG if yours will hold hot drinks.",
    photos: ["/work/shop/coasters-2.webp", "/work/shop/coasters-1.webp", "/work/shop/coasters-3.webp"], price: 30, makerworld: 3955806,
    snapmaker: "https://space.snapmaker.com/en/model/66068-world-drive-coasters-with-skyline-holder",
  },
  {
    id: "zwift-ride-xbox-holder", name: "Xbox controller holder for Zwift Ride", collection: STORAGE, search: "Xbox controller holder for Zwift Ride",
    about: "Clips an Xbox Series X|S controller to the centre tray of the Zwift Ride, within reach while you pedal. No screws: the clip snaps onto the tray and the cradle slides into it. Not affiliated with Zwift or Microsoft.",
    photos: ["/work/shop/zwift-1.webp", "/work/shop/zwift-2.webp", "/work/shop/zwift-3.webp"], price: 16, material: "PETG", makerworld: 3918117,
    snapmaker: "https://space.snapmaker.com/en/model/64691-xbox-controller-holder-for-zwift-ride",
  },
  {
    id: "camper-van-magnets", name: "Camper van, mountain and typewriter magnets", collection: MAGNETS, search: "Retro fridge magnets, set of 5",
    about: "Five small fridge magnets in two colours: a camper van, a mountain with a forest, a typewriter, a rotary phone and a jar of dill pickles. The name is engraved in the back of each one. Any light and dark pair of colours works.",
    photos: ["/work/shop/green-magnets-1.webp", "/work/shop/green-magnets-2.webp"], price: 21, makerworld: 3913424,
  },
  {
    id: "fossil-magnets", name: "Fossil fridge magnets", collection: MAGNETS, search: "Fossil fridge magnets, set of 4",
    about: "Four fossils carved in relief: an ammonite, a trilobite, a sand dollar and a fern. The name is engraved in the back of each one. Bone, sand or grey suits them.",
    photos: ["/work/shop/fossils-1.webp", "/work/shop/fossils-2.webp"], price: 15, makerworld: 3909762,
  },
  {
    id: "pegboard-storage-set", name: "Pegboard storage set", collection: STORAGE, search: "Pegboard organizer set",
    about: "Racks, bins, a shelf and hooks for standard pegboard with 1/4 inch holes on 1 inch centres. Tell me whether your board is 1/8 or 1/4 inch thick and I'll print the version that fits. Not for IKEA Skadis. The photos show the two racks, bins and shelf; keep it to light tools and supplies.",
    photos: ["/work/shop/pegboard-1.webp", "/work/shop/pegboard-2.webp", "/work/shop/pegboard-4.webp"], price: 45, material: "PETG", makerworld: 3907210,
    snapmaker: "https://space.snapmaker.com/en/model/64106-pegboard-storage-set-racks-bins-boxes-and-hooks",
  },
  {
    id: "pnw-tree-magnets", name: "Pacific Northwest tree magnets", collection: MAGNETS, search: "Pacific Northwest tree fridge magnets, set of 6",
    about: "Six local trees as fridge magnets: Douglas fir, western red cedar, Sitka spruce, western hemlock, Pacific madrone and bigleaf maple. Each is about 75 mm tall in four colours. Want just one or two? They're $10 each.",
    photos: ["/work/shop/trees-1.webp", "/work/shop/trees-2.webp", "/work/shop/trees-3.webp"], price: 60, makerworld: 3907154,
  },
  {
    id: "fidgets-pocket-capybara", name: "Pocket capybara", collection: FUN, search: "Flexi capybara fidget",
    about: "A tiny flexi capybara with an orange on its head, small enough to live in your pocket. The head, body and legs all move, and there's a loop for a keyring. About 62 mm long.",
    photos: ["/work/pocket-capybaras.webp", "/work/pocket-capybara-in-hand.webp", "/work/pocket-capybara-head.webp"], price: 10, makerworld: 3709943,
    file: "/models/fidgets/pocket-capybara.glb", mb: 0.2,
  },
  {
    id: "excavator-bucket-key-holder-v2", name: "Excavator bucket key holder V2", collection: STORAGE, search: "Excavator bucket key holder with your name",
    about: "Hang your keys on the teeth and drop your wallet or phone in the bucket. This version has stronger teeth and flush artwork, and can carry your company name or logo. 150 mm wide, on two screws.",
    photos: ["/work/shop/bucket-v2-1.webp"], price: 79, makerworld: 3704594,
  },
  {
    id: "good-kid-figurine", name: "Good Kid album art figurine", collection: FUN,
    about: "A multi-colour figurine of one of the band Good Kid's album covers.",
    photos: ["/work/good-kid-figurine.webp"], makerworld: 3516863,
  },
  {
    id: "buff-dog-phone-stand", name: "Buff dog phone stand", collection: HOME, search: "Dog phone stand and desk organizer",
    about: "A hard-hat pup that holds your phone sideways on two paintbrushes. The base has a sticky-note tray, a pen cup and a front plate for your name, with room for an NFC tag. The pup is about 178 mm tall.",
    photos: ["/work/shop/dog-1.webp", "/work/shop/dog-2.webp"], makerworld: 3490141,
  },
  {
    id: "predator-badlands-sword", name: "Predator Badlands sword", collection: FUN,
    about: "An 18 inch tall display sword in four colours.",
    photos: ["/work/shop/sword-1.webp"], makerworld: 3465852,
  },
  {
    id: "predator-badlands-mask", name: "Predator Badlands mask", collection: FUN,
    about: "A wearable mask with the colours printed in, nothing painted.",
    photos: ["/work/predator-mask.webp", "/work/predator-mask-side.webp"], makerworld: 3455162,
  },
  {
    id: "keyholders-bucket", name: "Excavator bucket key holder", collection: STORAGE, search: "Excavator bucket key holder",
    about: "A wall-mounted key holder shaped like an excavator bucket. The five teeth are key hooks and the bucket catches loose change, earbuds or a wallet. 150 mm wide, on two screws.",
    photos: ["/work/shop/bucket-1.webp"], price: 23, makerworld: 3420584,
    file: "keyholders/bucket.3mf", mb: 0, video: { id: "nSBOuU-zwmc", date: "2026-10-11" },
  },
  {
    id: "hopper-bins", name: "Hopper bins with magnetic lips", collection: STORAGE, search: "Hopper bins with magnetic lids",
    about: "Black bins for small parts with see-through blue lids, held shut by magnets in the lips. Tell me how many you need.",
    photos: ["/work/shop/hopper-1.webp", "/work/shop/hopper-3.webp"], material: "PETG", makerworld: 3336562,
  },
  {
    id: "cycling-jersey-and-bibs", name: "Enlesce bibs and jersey", collection: FUN, search: "Cycling jersey and bibs model",
    about: "A tiny cycling jersey and pair of bib shorts for a rider's desk or shelf.",
    photos: ["/work/shop/jersey-1.webp"], price: 12, makerworld: 3286166,
  },
  {
    id: "face-vase", name: "Female face vase", collection: HOME, search: "Art nouveau face vase",
    about: "A quiet face lost in thought, with hair dissolving into art nouveau vines that wrap the vase. For dried stems, a small succulent or on its own.",
    photos: ["/work/art-vase.webp"], price: 44, makerworld: 3231188,
  },
  {
    id: "welsh-dragon-iphone-15-case", name: "Welsh dragon iPhone 15 case", collection: HOME, search: "Welsh dragon iPhone 15 case",
    about: "An iPhone 15 case with a raised red Welsh dragon. Tell me if you have another phone or another picture in mind.",
    photos: ["/work/dragon-phone-case.webp"], price: 22, makerworld: 3164955,
  },
  {
    id: "bobblehead-hockey-stick", name: "Hockey stick for bobbleheads", collection: FUN, search: "Replacement hockey stick for a bobblehead",
    about: "A replacement stick for a bobblehead that lost or broke its own. Pick the colours for the shaft and the tape.",
    photos: ["/work/shop/hockey-1.webp"], price: 11, makerworld: 3074363,
  },
  {
    id: "downtown-vancouver-model", name: "Downtown Vancouver, 9 tiles", collection: HOME, search: "3D printed map of downtown Vancouver",
    about: "Downtown Vancouver in nine tiles that fit together, with the street grid, waterfront, parks and every building. Comes as loose tiles; ask if you'd like it framed.",
    photos: ["/work/downtown-vancouver.webp", "/work/vancouver-city-framed.webp"], price: 185, makerworld: 2890655,
  },
  {
    id: "round-lamp-base", name: "Round lamp base", collection: HOME, search: "Round lamp base for an E27 socket",
    about: "A flat, low lamp base for a small lamp or pendant socket. 70 mm across and 13 mm high, with a 32 mm opening for an E27 socket cup. The photo shows it under a shade; the price is for the base only, without the shade or wiring.",
    photos: ["/work/shop/lamp-1.webp"], price: 10, makerworld: 2853069,
  },
].map((m) => ({ show: true, listed: true, preview: m.photos[0] || null, ...m }));
