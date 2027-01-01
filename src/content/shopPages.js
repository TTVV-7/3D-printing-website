// One page per shop category, /shop/<slug>/, with the category's models on it.
// The models, prices and photos come from src/models/profile.js, so a new model
// there shows up here too. Off while the shop is small (SMALL_SHOP there); check
// these words still fit what's on sale when it grows again.
import { inShop, shopCategories } from "../models/profile.js";

const words = {
  magnets: {
    title: "3D printed fridge magnets made in Vancouver: trees, ducks, fossils",
    h1: "Fridge magnets",
    description: "3D printed fridge magnets designed and made in Vancouver: West Coast trees, tiny ducks, fossils, camper vans and more. Sold in sets, shipped across Canada.",
    lead: "Little sculptures with a magnet in the back, designed and printed in Vancouver.",
    sections: [
      { h2: "Good to know", list: ["Each one is a real 3D shape, printed in colour. Nothing is painted.", "They hold a few sheets of paper on a steel fridge. Some stainless steel fridges aren't magnetic, so test yours with any magnet first.", "Want other colours? Say so when you order.", "Small magnets are dangerous if swallowed. Keep them away from young children and pets."] },
    ],
    related: ["/custom/fridge-magnets/", "/work/pnw-tree-magnets/", "/guides/3d-printed-gift-ideas/"],
  },
  home: {
    title: "3D printed home and desk pieces: coasters, vases, city models",
    h1: "Home and desk",
    description: "3D printed things for the house and the desk: coasters with a holder, a face vase, a dog phone stand, a downtown Vancouver model and more. Made to order in Vancouver, shipped across Canada.",
    lead: "Things to look at and things to use, made to order in your colours.",
    sections: [
      { h2: "Good to know", list: ["PLA is the usual material indoors. It softens under a very hot mug or in a hot car, so ask for PETG if that could happen.", "Vases are best for dried stems, or with a glass tube inside for water.", "Wipe them with a damp cloth. The dishwasher is too hot."] },
    ],
    related: ["/work/downtown-vancouver-city-model/", "/custom/relief-maps/", "/guides/pla-vs-petg-vs-tpu/"],
  },
  storage: {
    title: "3D printed storage, pegboard hooks, key holders and bins",
    h1: "Storage and holders",
    description: "3D printed pegboard sets, small-parts bins, an excavator bucket key holder and a controller holder for Zwift Ride. Made to order in Vancouver, shipped across Canada.",
    lead: "Places to put things: on the pegboard, by the door, in the workshop and on the bike.",
    sections: [
      { h2: "Good to know", list: ["The pegboard set fits standard board with 1/4 inch holes on 1 inch centres. Tell me if yours is 1/8 or 1/4 inch thick.", "Workshop pieces print in PETG, which takes knocks better than PLA.", "Need another size? Send measurements and ask."] },
      { h2: "Drawer organizers", paras: ["For bins that lock onto a grid, see the Gridfinity page. Enter your drawer's size and it works out the baseplate and the price."] },
    ],
    cta: { href: "/gridfinity/", label: "Fit a drawer with Gridfinity" },
    related: ["/custom/mounts-and-stands/", "/guides/how-to-measure-a-part/", "/guides/how-strong-are-3d-prints/"],
  },
  toys: {
    title: "3D printed fidgets, minis and display pieces made in Canada",
    h1: "Toys and display",
    description: "3D printed fidgets and small display pieces: a pocket capybara that wiggles, a tiny cycling jersey and a hockey stick for bobbleheads. Made in Vancouver, shipped across Canada.",
    lead: "Small, silly and good to fiddle with.",
    sections: [
      { h2: "Good to know", list: ["The capybara prints in one piece with its joints already moving.", "These are desk toys for older kids and adults. Small parts can come loose, so they're not for children under three.", "Ordering for a party or a class? Ten or more of the same thing costs less each."] },
    ],
    related: ["/work/pocket-capybaras/", "/custom/game-pieces/", "/guides/3d-printed-gift-ideas/"],
  },
};

export const shopPages = shopCategories.map((c) => {
  const models = inShop.filter((m) => m.collection === c.name);
  return { section: "shop", cta: { href: "/models/", label: "See the whole shop" }, path: c.path, models: models.map((m) => m.id), photos: [], image: models[0]?.preview, ...words[c.slug] };
});
