// Ready-to-print shop models. Written by scripts/shop-models/catalog.py (see the
// README there): change a design and rerun it rather than editing here. To hide
// one, or add photos of a real print, use READY_EXTRAS in catalog.js.

// Filament colours offered in the shop's colour picker.
export const FILAMENTS = {
  "black": {
    "name": "Black",
    "hex": "#1d1d1f"
  },
  "white": {
    "name": "White",
    "hex": "#f4f3ef"
  },
  "grey": {
    "name": "Grey",
    "hex": "#8f959c"
  },
  "charcoal": {
    "name": "Charcoal",
    "hex": "#43474d"
  },
  "red": {
    "name": "Red",
    "hex": "#c92a2a"
  },
  "orange": {
    "name": "Orange",
    "hex": "#ff5b1f"
  },
  "yellow": {
    "name": "Yellow",
    "hex": "#f6c21c"
  },
  "green": {
    "name": "Green",
    "hex": "#2f8f46"
  },
  "forest": {
    "name": "Forest green",
    "hex": "#23513a"
  },
  "sage": {
    "name": "Sage",
    "hex": "#8fa98a"
  },
  "teal": {
    "name": "Teal",
    "hex": "#1f8a8a"
  },
  "sky": {
    "name": "Sky blue",
    "hex": "#7db9e8"
  },
  "blue": {
    "name": "Blue",
    "hex": "#2456c4"
  },
  "navy": {
    "name": "Navy",
    "hex": "#1f3358"
  },
  "purple": {
    "name": "Purple",
    "hex": "#6d4bb3"
  },
  "pink": {
    "name": "Pink",
    "hex": "#f29bb2"
  },
  "terracotta": {
    "name": "Terracotta",
    "hex": "#bf5b3d"
  },
  "brown": {
    "name": "Brown",
    "hex": "#6b4226"
  },
  "tan": {
    "name": "Tan",
    "hex": "#c49a6c"
  },
  "cream": {
    "name": "Cream",
    "hex": "#efe3c8"
  },
  "warmwhite": {
    "name": "Warm white",
    "hex": "#fff1d6"
  }
};

// Line under each collection's heading.
export const COLLECTION_NOTES = {
  "Little locals": "Palm-sized West Coast animals, printed in colour in one piece. Nothing painted.",
  "Flexi animals": "Fidgets that print already jointed.",
  "Planters & vases": "For windowsills, desks and shelves.",
  "Lamps & lanterns": "Made for LED tea lights and puck lights, never a real flame.",
  "Desk": "Stands, pots and holders for the place you work.",
  "Home": "For walls, shelves, sinks and gardens.",
  "Games & gifts": "To play with, hang up or give away."
};

export const ready = [
  {"id": "local-black-bear", "name": "Black bear", "search": "Black bear figurine", "collection": "Little locals", "about": "A sitting black bear with a tan muzzle and a sockeye in its paws. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-black-bear.glb", "preview": "/models/ready/local-black-bear.webp", "mb": 0.1, "material": "PLA", "price": 11, "sizeMm": [49, 56, 72], "colours": [{"slot": "body", "label": "Bear", "colour": "black"}, {"slot": "muzzle", "label": "Muzzle", "colour": "tan"}, {"slot": "fish", "label": "Salmon", "colour": "red"}, {"slot": "head", "label": "Salmon head", "colour": "green"}]},
  {"id": "local-beaver", "name": "Beaver", "search": "Beaver figurine", "collection": "Little locals", "about": "A stout little beaver with big orange teeth, a cross-hatched tail and a birch log. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-beaver.glb", "preview": "/models/ready/local-beaver.webp", "mb": 0.2, "material": "PLA", "price": 10, "sizeMm": [42, 82, 59], "colours": [{"slot": "body", "label": "Beaver", "colour": "brown"}, {"slot": "dark", "label": "Tail and nose", "colour": "black"}, {"slot": "log", "label": "Birch log", "colour": "cream"}, {"slot": "teeth", "label": "Teeth", "colour": "orange"}]},
  {"id": "local-canada-goose", "name": "Canada goose", "search": "Canada goose figurine", "collection": "Little locals", "about": "The boss of the seawall, mid-stare. Black neck, white chinstrap and layered wing feathers. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-canada-goose.glb", "preview": "/models/ready/local-canada-goose.webp", "mb": 0.5, "material": "PLA", "price": 10, "sizeMm": [39, 80, 77], "colours": [{"slot": "body", "label": "Body", "colour": "brown"}, {"slot": "black", "label": "Neck", "colour": "black"}, {"slot": "white", "label": "Chinstrap", "colour": "white"}, {"slot": "feather", "label": "Feathers", "colour": "tan"}]},
  {"id": "local-barred-owl", "name": "Barred owl", "search": "Barred owl figurine", "collection": "Little locals", "about": "A round forest owl with feathered chest bars, a heart-shaped face and a cedar stump to sit on. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-barred-owl.glb", "preview": "/models/ready/local-barred-owl.webp", "mb": 0.6, "material": "PLA", "price": 10, "sizeMm": [48, 47, 71], "colours": [{"slot": "body", "label": "Feathers", "colour": "brown"}, {"slot": "face", "label": "Face", "colour": "cream"}, {"slot": "dark", "label": "Eyes", "colour": "black"}, {"slot": "beak", "label": "Beak", "colour": "yellow"}]},
  {"id": "local-sasquatch", "name": "Sasquatch", "search": "Sasquatch figurine", "collection": "Little locals", "about": "Caught mid-stride, looking back at the camera, shaggy fur and all. Stands on a mossy forest floor. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-sasquatch.glb", "preview": "/models/ready/local-sasquatch.webp", "mb": 0.5, "material": "PLA", "price": 10, "sizeMm": [57, 50, 88], "colours": [{"slot": "body", "label": "Fur", "colour": "brown"}, {"slot": "skin", "label": "Face", "colour": "tan"}, {"slot": "moss", "label": "Moss", "colour": "green"}, {"slot": "dark", "label": "Eyes", "colour": "black"}]},
  {"id": "local-raccoon", "name": "Raccoon", "search": "Raccoon figurine", "collection": "Little locals", "about": "A masked bandit hugging a stolen doughnut, with a ringed tail wrapped round its feet. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-raccoon.glb", "preview": "/models/ready/local-raccoon.webp", "mb": 0.3, "material": "PLA", "price": 11, "sizeMm": [57, 51, 72], "colours": [{"slot": "body", "label": "Fur", "colour": "grey"}, {"slot": "dark", "label": "Mask and rings", "colour": "black"}, {"slot": "light", "label": "Light fur", "colour": "white"}, {"slot": "treat", "label": "Doughnut", "colour": "pink"}]},
  {"id": "local-sea-otter", "name": "Sea otter", "search": "Sea otter figurine", "collection": "Little locals", "about": "Floating on its back, cracking an urchin on its chest. Lies flat on a desk or a shelf. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-sea-otter.glb", "preview": "/models/ready/local-sea-otter.webp", "mb": 0.2, "material": "PLA", "price": 10, "sizeMm": [36, 107, 42], "colours": [{"slot": "body", "label": "Fur", "colour": "brown"}, {"slot": "face", "label": "Face", "colour": "cream"}, {"slot": "dark", "label": "Nose and eyes", "colour": "black"}, {"slot": "urchin", "label": "Urchin", "colour": "purple"}]},
  {"id": "local-moose", "name": "Moose", "search": "Moose figurine", "collection": "Little locals", "about": "A long-legged moose with wide palmate antlers and a very serious nose. Prints in one piece with the colours built in, nothing painted.", "file": "/models/ready/local-moose.glb", "preview": "/models/ready/local-moose.webp", "mb": 0.2, "material": "PLA", "price": 11, "sizeMm": [89, 81, 100], "colours": [{"slot": "body", "label": "Moose", "colour": "brown"}, {"slot": "antler", "label": "Antlers", "colour": "tan"}, {"slot": "dark", "label": "Hooves and nose", "colour": "charcoal"}, {"slot": "light", "label": "Muzzle", "colour": "cream"}]},
  {"id": "flexi-orca", "name": "Flexi orca", "search": "Articulated orca fidget toy", "collection": "Flexi animals", "about": "A resident orca that swims through your fingers: white eye patches, a grey saddle and a tall dorsal fin. Prints already jointed.", "file": "/models/ready/flexi-orca.glb", "preview": "/models/ready/flexi-orca.webp", "mb": 0.1, "material": "PLA", "price": 12, "sizeMm": [154, 62, 47], "colours": [{"slot": "body", "label": "Orca", "colour": "black"}, {"slot": "white", "label": "Patches", "colour": "white"}, {"slot": "saddle", "label": "Saddle", "colour": "grey"}]},
  {"id": "flexi-sockeye", "name": "Flexi sockeye salmon", "search": "Articulated salmon fidget toy", "collection": "Flexi animals", "about": "Spawning colours: bright red back, green head, hooked jaw. Give it a wiggle and send it upstream. Prints already jointed.", "file": "/models/ready/flexi-sockeye.glb", "preview": "/models/ready/flexi-sockeye.webp", "mb": 0.1, "material": "PLA", "price": 10, "sizeMm": [158, 39, 40], "colours": [{"slot": "body", "label": "Body", "colour": "red"}, {"slot": "head", "label": "Head", "colour": "green"}, {"slot": "dark", "label": "Spots and eyes", "colour": "black"}, {"slot": "light", "label": "Belly", "colour": "cream"}]},
  {"id": "flexi-garter-snake", "name": "Flexi garter snake", "search": "Articulated snake fidget toy", "collection": "Flexi animals", "about": "Sixteen linked segments with a yellow racing stripe and a forked tongue. It coils, slithers and hangs off a monitor. Prints already jointed.", "file": "/models/ready/flexi-garter-snake.glb", "preview": "/models/ready/flexi-garter-snake.webp", "mb": 0.1, "material": "PLA", "price": 10, "sizeMm": [225, 80, 16], "colours": [{"slot": "body", "label": "Snake", "colour": "black"}, {"slot": "stripe", "label": "Stripe", "colour": "yellow"}, {"slot": "tongue", "label": "Tongue", "colour": "red"}]},
  {"id": "flexi-axolotl", "name": "Flexi axolotl", "search": "Articulated axolotl fidget toy", "collection": "Flexi animals", "about": "A smiling pink axolotl with frilly gills and a paddle tail. Prints already jointed.", "file": "/models/ready/flexi-axolotl.glb", "preview": "/models/ready/flexi-axolotl.webp", "mb": 0.3, "material": "PLA", "price": 12, "sizeMm": [148, 70, 28], "colours": [{"slot": "body", "label": "Axolotl", "colour": "pink"}, {"slot": "gills", "label": "Gills", "colour": "purple"}, {"slot": "dark", "label": "Eyes", "colour": "black"}]},
  {"id": "vase-candy-twist", "name": "Candy twist vase", "search": "Spiral striped vase", "collection": "Planters & vases", "about": "Twelve fluted ribs spiral from foot to rim in alternating colours. For dried stems, or drop a glass tube inside for fresh ones.", "file": "/models/ready/vase-candy-twist.glb", "preview": "/models/ready/vase-candy-twist.webp", "mb": 0.5, "material": "PLA", "price": 30, "sizeMm": [89, 89, 190], "colours": [{"slot": "body", "label": "Vase", "colour": "white"}, {"slot": "twist", "label": "Stripes", "colour": "teal"}, {"slot": "rim", "label": "Rim", "colour": "navy"}]},
  {"id": "planter-north-shore", "name": "North Shore planter", "search": "Mountain plant pot with saucer", "collection": "Planters & vases", "about": "Four ridgelines step back round the pot, from dark forest to snowy peaks. Drain holes and a matching saucer. Fits a 4 inch nursery pot.", "file": "/models/ready/planter-north-shore.glb", "preview": "/models/ready/planter-north-shore.webp", "mb": 0.1, "material": "PLA", "price": 41, "sizeMm": [137, 137, 112], "colours": [{"slot": "body", "label": "Sky", "colour": "sky"}, {"slot": "far", "label": "Far ridge", "colour": "grey"}, {"slot": "mid", "label": "Middle ridge", "colour": "sage"}, {"slot": "near", "label": "Near ridge", "colour": "forest"}]},
  {"id": "planter-gem", "name": "Faceted gem planter", "search": "Geometric plant pot with saucer", "collection": "Planters & vases", "about": "Sharp triangular facets that catch the light, with a contrast base that doubles as the saucer. Drain holes inside.", "file": "/models/ready/planter-gem.glb", "preview": "/models/ready/planter-gem.webp", "mb": 0.1, "material": "PLA", "price": 32, "sizeMm": [116, 116, 108], "colours": [{"slot": "body", "label": "Pot", "colour": "terracotta"}, {"slot": "base", "label": "Base", "colour": "cream"}]},
  {"id": "planter-fair-isle", "name": "Fair Isle knit planter", "search": "Knit sweater plant pot", "collection": "Planters & vases", "about": "Every stitch is modelled: a chunky knit pot with cedars and snowflakes worked into the pattern, like a cabin sweater for your plant.", "file": "/models/ready/planter-fair-isle.glb", "preview": "/models/ready/planter-fair-isle.webp", "mb": 2.6, "material": "PLA", "price": 35, "sizeMm": [116, 116, 114], "colours": [{"slot": "body", "label": "Main yarn", "colour": "cream"}, {"slot": "yarn", "label": "Pattern", "colour": "red"}, {"slot": "accent", "label": "Cedars", "colour": "forest"}]},
  {"id": "planter-herb", "name": "Self-watering herb pot", "search": "Self-watering herb planter", "collection": "Planters & vases", "about": "A woven-look pot that sits in its own water tank: fill it at the spout and the soil sips through a wick foot as it needs it. Basil's best friend.", "file": "/models/ready/planter-herb.glb", "preview": "/models/ready/planter-herb.webp", "mb": 0.3, "material": "PETG", "price": 47, "sizeMm": [138, 122, 122], "colours": [{"slot": "body", "label": "Pot", "colour": "white"}, {"slot": "tank", "label": "Water tank", "colour": "sage"}]},
  {"id": "planter-d20", "name": "D20 planter", "search": "D20 dice planter", "collection": "Planters & vases", "about": "A natural 20 for the windowsill. Every number is inlaid in a second colour, with a drain hole and a round tray to stand on.", "file": "/models/ready/planter-d20.glb", "preview": "/models/ready/planter-d20.webp", "mb": 0.1, "material": "PLA", "price": 26, "sizeMm": [105, 122, 98], "colours": [{"slot": "body", "label": "Dice", "colour": "purple"}, {"slot": "number", "label": "Numbers", "colour": "yellow"}]},
  {"id": "lantern-forest", "name": "Cedar forest lantern", "search": "Forest LED tea light lantern", "collection": "Lamps & lanterns", "about": "Dark firs in front of a glowing sky with a full moon behind them. Made for an LED tea light or puck light, never a real flame.", "file": "/models/ready/lantern-forest.glb", "preview": "/models/ready/lantern-forest.webp", "mb": 0.1, "material": "PLA", "price": 23, "sizeMm": [93, 93, 120], "colours": [{"slot": "trees", "label": "Trees", "colour": "black"}, {"slot": "sky", "label": "Sky", "colour": "warmwhite"}, {"slot": "moon", "label": "Moon", "colour": "yellow"}]},
  {"id": "lantern-moon", "name": "Crater moon lamp", "search": "Small moon lamp with stand", "collection": "Lamps & lanterns", "about": "A pocket moon with real-looking seas and craters that show up when it's lit, on a three-legged walnut-brown stand. Made for an LED tea light or puck light, never a real flame.", "file": "/models/ready/lantern-moon.glb", "preview": "/models/ready/lantern-moon.webp", "mb": 0.3, "material": "PLA", "price": 25, "sizeMm": [105, 106, 116], "colours": [{"slot": "moon", "label": "Moon", "colour": "warmwhite"}, {"slot": "stand", "label": "Stand", "colour": "brown"}]},
  {"id": "lantern-origami", "name": "Origami pleat lamp", "search": "Origami LED table lamp shade", "collection": "Lamps & lanterns", "about": "Crisp folded-paper pleats that twist one way and then back. Lights up a bedside table softly. Made for an LED tea light or puck light, never a real flame.", "file": "/models/ready/lantern-origami.glb", "preview": "/models/ready/lantern-origami.webp", "mb": 0.1, "material": "PLA", "price": 36, "sizeMm": [118, 118, 161], "colours": [{"slot": "shade", "label": "Shade", "colour": "warmwhite"}, {"slot": "base", "label": "Base", "colour": "terracotta"}]},
  {"id": "phone-stand-ranges", "name": "Mountain range phone stand", "search": "Mountain phone stand", "collection": "Desk", "about": "Four ridgelines hold any phone or small tablet at a comfortable angle, portrait or landscape, with a cable slot at the front.", "file": "/models/ready/phone-stand-ranges.glb", "preview": "/models/ready/phone-stand-ranges.webp", "mb": 0.1, "material": "PLA", "price": 26, "sizeMm": [96, 92, 102], "colours": [{"slot": "near", "label": "Near ridge", "colour": "forest"}, {"slot": "mid", "label": "Middle ridge", "colour": "sage"}, {"slot": "far", "label": "Far ridge", "colour": "grey"}, {"slot": "snow", "label": "Snow", "colour": "white"}]},
  {"id": "headphone-cedar", "name": "Cedar trunk headphone stand", "search": "Tree headphone stand", "collection": "Desk", "about": "A gnarled cedar trunk with a curved branch on top that won't crease your headband, rooted in a mossy base wide enough to stay put.", "file": "/models/ready/headphone-cedar.glb", "preview": "/models/ready/headphone-cedar.webp", "mb": 0.5, "material": "PLA", "price": 28, "sizeMm": [128, 128, 246], "colours": [{"slot": "bark", "label": "Bark", "colour": "brown"}, {"slot": "moss", "label": "Moss", "colour": "green"}, {"slot": "stone", "label": "Stones", "colour": "grey"}]},
  {"id": "organiser-honeycomb", "name": "Honeycomb desk organiser", "search": "Honeycomb desk organizer", "collection": "Desk", "about": "Seven hex cups at stepped heights with honey running down the sides and a bee keeping watch. Holds pens, scissors, clips and cards.", "file": "/models/ready/organiser-honeycomb.glb", "preview": "/models/ready/organiser-honeycomb.webp", "mb": 0.3, "material": "PLA", "price": 40, "sizeMm": [135, 129, 105], "colours": [{"slot": "comb", "label": "Comb", "colour": "cream"}, {"slot": "honey", "label": "Honey", "colour": "yellow"}, {"slot": "bee", "label": "Bee", "colour": "black"}, {"slot": "wing", "label": "Wings", "colour": "white"}]},
  {"id": "card-holder-fluke", "name": "Whale tail card holder", "search": "Whale tail business card holder", "collection": "Desk", "about": "A grey whale's fluke slipping under rippling water, with a slot that holds a stack of business cards.", "file": "/models/ready/card-holder-fluke.glb", "preview": "/models/ready/card-holder-fluke.webp", "mb": 0.1, "material": "PLA", "price": 14, "sizeMm": [104, 62, 63], "colours": [{"slot": "water", "label": "Water", "colour": "blue"}, {"slot": "whale", "label": "Whale", "colour": "charcoal"}, {"slot": "foam", "label": "Foam", "colour": "white"}]},
  {"id": "name-plate-peaks", "name": "Mountain name plate", "search": "Custom desk name plate", "collection": "Desk", "about": "Your name in raised letters in front of a snow-capped ridge. Any name or title up to 16 characters, in your colours.", "file": "/models/ready/name-plate-peaks.glb", "preview": "/models/ready/name-plate-peaks.webp", "mb": 0.1, "material": "PLA", "price": 16, "sizeMm": [180, 34, 56], "colours": [{"slot": "base", "label": "Base", "colour": "navy"}, {"slot": "peaks", "label": "Mountains", "colour": "grey"}, {"slot": "snow", "label": "Snow", "colour": "white"}, {"slot": "name", "label": "Name", "colour": "orange"}], "personal": {"label": "Name on the plate", "max": 16, "example": "ALEX MORGAN"}},
  {"id": "pen-pot-octopus", "name": "Octopus pen pot", "search": "Octopus pen holder", "collection": "Desk", "about": "A giant Pacific octopus with a hollow head for pens and eight curling arms that hold rings, clips and keys.", "file": "/models/ready/pen-pot-octopus.glb", "preview": "/models/ready/pen-pot-octopus.webp", "mb": 0.5, "material": "PLA", "price": 26, "sizeMm": [166, 166, 92], "colours": [{"slot": "body", "label": "Octopus", "colour": "terracotta"}, {"slot": "sucker", "label": "Suckers", "colour": "cream"}, {"slot": "dark", "label": "Eyes", "colour": "black"}]},
  {"id": "coasters-contour", "name": "Contour map coasters", "search": "Topographic map coaster set", "collection": "Home", "about": "Four coasters cut from one imaginary mountain, with engraved contour lines and three flush colours. Push the set together and the map lines up. Comes with a tray.", "file": "/models/ready/coasters-contour.glb", "preview": "/models/ready/coasters-contour.webp", "mb": 0.2, "material": "PLA", "price": 34, "sizeMm": [312, 188, 26], "colours": [{"slot": "low", "label": "Low ground", "colour": "navy"}, {"slot": "mid", "label": "Middle ground", "colour": "teal"}, {"slot": "high", "label": "High ground", "colour": "cream"}, {"slot": "tray", "label": "Tray", "colour": "charcoal"}]},
  {"id": "key-rack-ridge", "name": "Ridgeline key rack", "search": "Wall-mounted mountain key holder", "collection": "Home", "about": "Five sturdy pegs under a snowy skyline, with two keyhole slots on the back for screws. Keys, leashes, lanyards and hats.", "file": "/models/ready/key-rack-ridge.glb", "preview": "/models/ready/key-rack-ridge.webp", "mb": 0.1, "material": "PLA", "price": 19, "sizeMm": [220, 45, 86], "colours": [{"slot": "far", "label": "Far ridge", "colour": "grey"}, {"slot": "near", "label": "Near ridge", "colour": "forest"}, {"slot": "snow", "label": "Snow and pegs", "colour": "white"}]},
  {"id": "house-number", "name": "House number sign", "search": "Custom house number sign", "collection": "Home", "about": "Big, readable numbers over a cedar skyline, in weather-tough PETG with screw holes in the corners. Up to four digits, plus your street name.", "file": "/models/ready/house-number.glb", "preview": "/models/ready/house-number.webp", "mb": 0.1, "material": "PETG", "price": 27, "sizeMm": [220, 9, 130], "colours": [{"slot": "plate", "label": "Plate", "colour": "charcoal"}, {"slot": "number", "label": "Numbers", "colour": "white"}, {"slot": "trees", "label": "Trees", "colour": "forest"}], "personal": {"label": "House number and street", "max": 28, "example": "2418 Cedar Lane"}},
  {"id": "soap-dish-monstera", "name": "Monstera leaf soap dish", "search": "Monstera leaf soap dish with drip tray", "collection": "Home", "about": "A split-leaf tray with raised veins that keep the bar dry, on a drip tray you lift out to empty. PETG, so hot water is no problem.", "file": "/models/ready/soap-dish-monstera.glb", "preview": "/models/ready/soap-dish-monstera.webp", "mb": 0.1, "material": "PETG", "price": 20, "sizeMm": [142, 116, 15], "colours": [{"slot": "leaf", "label": "Leaf", "colour": "green"}, {"slot": "vein", "label": "Veins", "colour": "sage"}, {"slot": "tray", "label": "Tray", "colour": "cream"}]},
  {"id": "bookends-forest", "name": "Layered forest bookends", "search": "Forest bookends", "collection": "Home", "about": "A pair of bookends with three layers of firs fading into the mist, and a bear on one side. Wide feet slide under the books to hold them up.", "file": "/models/ready/bookends-forest.glb", "preview": "/models/ready/bookends-forest.webp", "mb": 0.1, "material": "PLA", "price": 38, "sizeMm": [228, 74, 117], "colours": [{"slot": "near", "label": "Near trees", "colour": "forest"}, {"slot": "mid", "label": "Middle trees", "colour": "sage"}, {"slot": "far", "label": "Far trees", "colour": "cream"}, {"slot": "bear", "label": "Bear", "colour": "black"}]},
  {"id": "herb-markers", "name": "Herb garden markers", "search": "Custom herb garden markers", "collection": "Home", "about": "Six pointed stakes with raised names and a sprig on each: basil, mint, thyme, sage, dill and chives. Want tomatoes and peppers instead? Just say so.", "file": "/models/ready/herb-markers.glb", "preview": "/models/ready/herb-markers.webp", "mb": 0.1, "material": "PETG", "price": 13, "sizeMm": [181, 117, 4], "colours": [{"slot": "stake", "label": "Stakes", "colour": "cream"}, {"slot": "leaf", "label": "Names", "colour": "green"}], "personal": {"label": "Six plant names", "max": 70, "example": "Basil, Mint, Thyme, Sage, Dill, Chives"}},
  {"id": "dice-tower-keep", "name": "Castle dice tower", "search": "Castle dice tower with tray", "collection": "Games & gifts", "about": "Drop your dice in the battlements and they tumble down three hidden ramps into the courtyard. Real stone texture, arrow slits and a wooden door.", "file": "/models/ready/dice-tower-keep.glb", "preview": "/models/ready/dice-tower-keep.webp", "mb": 0.5, "material": "PLA", "price": 44, "sizeMm": [104, 156, 166], "colours": [{"slot": "stone", "label": "Stone", "colour": "grey"}, {"slot": "roof", "label": "Roof", "colour": "red"}, {"slot": "wood", "label": "Wood", "colour": "brown"}, {"slot": "dark", "label": "Windows", "colour": "charcoal"}]},
  {"id": "tic-tac-toe-peaks", "name": "Peaks and cedars tic-tac-toe", "search": "Tic-tac-toe game set", "collection": "Games & gifts", "about": "Five little mountains against five little cedars. A matching side tray keeps all ten pieces together.", "file": "/models/ready/tic-tac-toe-peaks.glb", "preview": "/models/ready/tic-tac-toe-peaks.webp", "mb": 0.1, "material": "PLA", "price": 27, "sizeMm": [126, 172, 35], "colours": [{"slot": "board", "label": "Board", "colour": "tan"}, {"slot": "tree", "label": "Cedars", "colour": "forest"}, {"slot": "peak", "label": "Peaks", "colour": "grey"}, {"slot": "snow", "label": "Snow", "colour": "white"}]},
  {"id": "heart-box", "name": "Initials heart box", "search": "Personalized heart box", "collection": "Games & gifts", "about": "A two-tone keepsake box with a snug lift-off lid and two sets of initials inlaid flush on top. For rings, notes or chocolates.", "file": "/models/ready/heart-box.glb", "preview": "/models/ready/heart-box.webp", "mb": 0.1, "material": "PLA", "price": 17, "sizeMm": [94, 80, 43], "colours": [{"slot": "box", "label": "Box", "colour": "red"}, {"slot": "lid", "label": "Lid", "colour": "pink"}, {"slot": "inlay", "label": "Initials", "colour": "white"}], "personal": {"label": "Initials", "max": 9, "example": "A + J"}},
  {"id": "snowflake-ornaments", "name": "Snowflake ornament trio", "search": "Snowflake Christmas ornaments", "collection": "Games & gifts", "about": "Three different six-sided snowflakes with an inlaid second colour, each with a hanging loop. Pretty in a window all winter.", "file": "/models/ready/snowflake-ornaments.glb", "preview": "/models/ready/snowflake-ornaments.webp", "mb": 0.4, "material": "PLA", "price": 10, "sizeMm": [165, 151, 4], "colours": [{"slot": "flake", "label": "Snowflakes", "colour": "white"}, {"slot": "inlay", "label": "Inlay", "colour": "sky"}]},
];
