// What the shop (/models/) shows: the models Tom has published on MakerWorld and
// Snapmaker Space, newest first, with photos of the real prints. When a model
// goes up there, add it at the top here, unless it uses someone else's characters or
// art: Tom keeps those off the shop (the Predator mask and sword, Good Kid).
//
// Only the ids in IN_SHOP are on sale for now (Tom, Jan 1 2027). To bring a model
// back, add its id there. The others keep their own pages, for anyone with the
// link, but nothing in the shop, the home page or the menu points to them.
//
//   id         its page address, /models/<id>/ (don't change one that's live)
//   collection the filter it sits under
//   about      the first sentence is also its description in search results
//   photos     real prints (paths in public/); the first is the cover
//   price      CAD for one (or one set), in the colours in the photo; leave
//              out for "Ask for a price". Rounded to the nearest $5.
//   pieces     what's in a set, shown beside the price
//   packs      sizes to pick from, smallest first, instead of price: each has
//              a name and a price, and a count if it's more of the same
//   makerworld its MakerWorld model number; `snapmaker` its Snapmaker Space page
//   etsy       its Etsy listing: "Buy on Etsy" becomes the way to buy it, so keep the
//              packs and prices here the same as there
//   file, mb   optional 3D view, as in catalog.js
export const IN_SHOP = ["unhinged-ducks", "world-drive-coasters"];

export const MAKERWORLD = "https://makerworld.com/en/models/";

// The filters, in the order they're shown. /models/?category=<slug> opens one.
const MAGNETS = "Fridge magnets";
const HOME = "Home & desk";
const STORAGE = "Storage & holders";
const FUN = "Toys & display";
export const CATEGORIES = [
  { slug: "magnets", name: MAGNETS, path: "/shop/fridge-magnets/" },
  { slug: "home", name: HOME, path: "/shop/home-and-desk/" },
  { slug: "storage", name: STORAGE, path: "/shop/storage-and-holders/" },
  { slug: "toys", name: FUN, path: "/shop/toys-and-display/" },
];

export const profile = [
  {
    id: "unhinged-ducks", name: "Unhinged little ducks", collection: MAGNETS, search: "Funny duck fridge magnets, 5 or 10",
    about: "Ten tiny yellow ducks for the fridge, and only one of them is behaving. The rest: big bum, long neck, screaming, two-headed, chonky, melting, diving, pointy hat and dino duck. The set of five is the regular, big bum, screaming, two-headed and melting ducks. Flat backs with a magnet in each, so they sit upright on the door.",
    photos: ["/work/shop/ducks-white.webp", "/work/shop/fridge-ducks-1.webp"], packs: [{ name: "5 ducks", count: 5, price: 10 }, { name: "All 10 ducks", count: 10, price: 18 }], makerworld: 3977524,
    etsy: "https://www.etsy.com/ca/listing/4652672095",
  },
  {
    id: "world-drive-coasters", name: "World Drive coasters", collection: HOME, search: "3D printed coaster set with holder",
    about: "Four drink coasters with a flush four-colour picture on the front and a message on the back. Add the black skyline holder to keep them stacked. The designs are a highway truck, a tugboat, a moon rover and a flying saucer. Each is 100 mm across. PLA can soften under a very hot mug, so ask for PETG if yours will hold hot drinks.",
    photos: ["/work/shop/coasters-white-holder.webp", "/work/shop/coasters-white-fronts.webp", "/work/shop/coasters-white-backs.webp", "/work/shop/coasters-1.webp"], packs: [{ name: "4 coasters", price: 24 }, { name: "4 with holder", price: 30 }], makerworld: 3955806,
    etsy: "https://www.etsy.com/ca/listing/4650779624",
    snapmaker: "https://space.snapmaker.com/en/model/66068-world-drive-coasters-with-skyline-holder",
  },
  {
    id: "zwift-ride-xbox-holder", name: "Xbox controller holder for Zwift Ride", collection: STORAGE, search: "Xbox controller holder for Zwift Ride",
    about: "Clips an Xbox Series X|S controller to the centre tray of the Zwift Ride, within reach while you pedal. No screws: the clip snaps onto the tray and the cradle slides into it. Not affiliated with Zwift or Microsoft.",
    photos: ["/work/shop/zwift-1.webp", "/work/shop/zwift-2.webp", "/work/shop/zwift-3.webp"], price: 15, material: "PETG", makerworld: 3918117,
    snapmaker: "https://space.snapmaker.com/en/model/64691-xbox-controller-holder-for-zwift-ride",
  },
  {
    id: "camper-van-magnets", name: "Camper van, mountain and typewriter magnets", collection: MAGNETS, search: "Retro fridge magnets, set of 5",
    about: "Five small fridge magnets in two colours: a camper van, a mountain with a forest, a typewriter, a rotary phone and a jar of dill pickles. The name is engraved in the back of each one. Any light and dark pair of colours works.",
    photos: ["/work/shop/green-magnets-1.webp", "/work/shop/green-magnets-2.webp"], pieces: "Set of 5", price: 10, makerworld: 3913424,
  },
  {
    id: "fossil-magnets", name: "Fossil fridge magnets", collection: MAGNETS, search: "Fossil fridge magnets, set of 4",
    about: "Four fossils carved in relief: an ammonite, a trilobite, a sand dollar and a fern. The name is engraved in the back of each one. Bone, sand or grey suits them.",
    photos: ["/work/shop/fossils-1.webp", "/work/shop/fossils-2.webp"], pieces: "Set of 4", price: 10, makerworld: 3909762,
  },
  {
    id: "pegboard-storage-set", name: "Pegboard storage set", collection: STORAGE, search: "Pegboard organizer set",
    about: "Eleven pieces: two tool racks, two bins, a shelf, a hex bit holder, four hooks and a cord saddle. For standard pegboard with 1/4 inch holes on 1 inch centres. Tell me whether your board is 1/8 or 1/4 inch thick and I'll print the version that fits. Not for IKEA Skadis. The photos show the two racks, bins and shelf; keep it to light tools and supplies.",
    photos: ["/work/shop/pegboard-1.webp", "/work/shop/pegboard-2.webp", "/work/shop/pegboard-4.webp"], pieces: "11 pieces", price: 45, material: "PETG", makerworld: 3907210,
    snapmaker: "https://space.snapmaker.com/en/model/64106-pegboard-storage-set-racks-bins-boxes-and-hooks",
  },
  {
    id: "pnw-tree-magnets", name: "Pacific Northwest tree magnets", collection: MAGNETS, search: "Pacific Northwest tree fridge magnets, set of 6",
    about: "Six local trees as fridge magnets: Douglas fir, western red cedar, Sitka spruce, western hemlock, Pacific madrone and bigleaf maple. Each is about 75 mm tall in four colours. Get one, any three or all six.",
    photos: ["/work/shop/trees-1.webp", "/work/shop/trees-2.webp", "/work/shop/trees-3.webp"], packs: [{ name: "1 tree", count: 1, price: 10 }, { name: "Any 3 trees", count: 3, price: 25 }, { name: "All 6 trees", count: 6, price: 45 }], makerworld: 3907154,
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
    photos: ["/work/bucket-key-holder-plain.webp"], price: 80, makerworld: 3704594,
  },
  {
    id: "buff-dog-phone-stand", name: "Buff dog phone stand", collection: HOME, search: "Dog phone stand and desk organizer",
    about: "A hard-hat pup that holds your phone sideways on two paintbrushes. The base has a sticky-note tray, a pen cup and a front plate for your name, with room for an NFC tag. The pup is about 178 mm tall.",
    photos: ["/work/mascot-stand-plain.webp", "/work/mascot-stand-in-use-plain.webp"], makerworld: 3490141,
  },
  {
    id: "keyholders-bucket", name: "Excavator bucket key holder", collection: STORAGE, search: "Excavator bucket key holder",
    about: "A wall-mounted key holder shaped like an excavator bucket. The five teeth are key hooks and the bucket catches loose change, earbuds or a wallet. 150 mm wide, on two screws.",
    photos: ["/work/shop/bucket-1.webp"], price: 25, makerworld: 3420584,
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
    photos: ["/work/shop/jersey-1.webp"], pieces: "Jersey and bibs", price: 10, makerworld: 3286166,
  },
  {
    id: "face-vase", name: "Female face vase", collection: HOME, search: "Art nouveau face vase",
    about: "A quiet face lost in thought, with hair dissolving into art nouveau vines that wrap the vase. For dried stems, a small succulent or on its own.",
    photos: ["/work/art-vase.webp"], price: 45, makerworld: 3231188,
  },
  {
    id: "welsh-dragon-iphone-15-case", name: "Welsh dragon iPhone 15 case", collection: HOME, search: "Welsh dragon iPhone 15 case",
    about: "An iPhone 15 case with a raised red Welsh dragon. Tell me if you have another phone or another picture in mind.",
    photos: ["/work/dragon-phone-case.webp"], price: 20, makerworld: 3164955,
  },
  {
    id: "bobblehead-hockey-stick", name: "Hockey stick for bobbleheads", collection: FUN, search: "Replacement hockey stick for a bobblehead",
    about: "A replacement stick for a bobblehead that lost or broke its own. Pick the colours for the shaft and the tape.",
    photos: ["/work/shop/hockey-1.webp"], price: 10, makerworld: 3074363,
  },
  {
    id: "downtown-vancouver-model", name: "Downtown Vancouver, 9 tiles", collection: HOME, search: "3D printed map of downtown Vancouver",
    about: "Downtown Vancouver in nine tiles that fit together, with the street grid, waterfront, parks and every building. Comes as loose tiles; ask if you'd like it framed.",
    photos: ["/work/downtown-vancouver.webp", "/work/vancouver-city-framed.webp"], pieces: "9 tiles", price: 185, makerworld: 2890655,
  },
  {
    id: "round-lamp-base", name: "Round lamp base", collection: HOME, search: "Round lamp base for an E27 socket",
    about: "A flat, low lamp base for a small lamp or pendant socket. 70 mm across and 13 mm high, with a 32 mm opening for an E27 socket cup. The photo shows it under a shade; the price is for the base only, without the shade or wiring.",
    photos: ["/work/shop/lamp-1.webp"], price: 10, makerworld: 2853069,
  },
].map((m) => ({ show: true, listed: IN_SHOP.includes(m.id), preview: m.photos[0] || null, ...(m.packs && { price: m.packs[0].price }), ...m }));

// What's on sale. With only a few things there are no categories: the shop is one
// short row, and the category pages (/shop/<slug>/) and menu groups are off
// (cloudflare/write-headers.mjs sends those addresses to the shop).
export const inShop = profile.filter((m) => m.listed);
export const SMALL_SHOP = inShop.length <= 4;
export const shopCategories = SMALL_SHOP ? [] : CATEGORIES.filter((c) => inShop.some((m) => m.collection === c.name));

// The price as the shop shows it: "5 for $10, 10 for $18", "4 coasters $24", "Set of 5, $10", "$20".
export function priceLabel(m) {
  if (m.packs) return m.packs.map((p) => (p.count ? `${p.count} for $${p.price}` : `${p.name} $${p.price}`)).join(", ");
  if (!m.price) return "Ask for a price";
  return m.pieces ? `${m.pieces}, $${m.price}` : `$${m.price}`;
}
