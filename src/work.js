// Portfolio shown in the "Recent work" section. Add a photo to public/work/
// (webp or jpg, ~1000px wide) and an entry here. Set `wide: true` on landscape
// or side-by-side photos to give them a double-width tile. Photos of real parts you've
// made -- brackets, enclosures, prototypes -- sell the service better than
// anything else on the page.
// Tapping a photo opens it full screen (src/components/WorkViewer.jsx) with a
// "Get one like this" button. Add an optional `story` (a sentence or two: who
// it was for, what it fixed, how long it took) to show under the photo there.
// `gallery: true` also shows the photo on /gallery/, under "Off our printers".
export const work = [
  {
    title: "Good Kid figurine",
    kind: "Designed & printed, multi-colour",
    photo: "/work/good-kid-figurine.webp",
    focus: "center top",
    alt: "Multi-colour 3D-printed figurine of a guitarist in a purple shirt among green vines and blue and orange flowers, on a black base",
  },
  {
    title: "Downtown Vancouver, framed",
    kind: "Designed & printed wall map",
    photo: "/work/vancouver-city-framed.webp",
    alt: "Framed 3D-printed map of downtown Vancouver on a wall: white buildings on a street grid, green parks and blue water",
  },
  {
    title: "Downtown Vancouver city model",
    kind: "Multi-colour display piece",
    photo: "/work/downtown-vancouver.webp",
    alt: "White 3D-printed skyscrapers of downtown Vancouver on a grey street grid with green parks",
  },
  {
    title: "Art nouveau face vase",
    kind: "Fine-detail print",
    photo: "/work/art-vase.webp",
    focus: "center 15%",
    alt: "White 3D-printed vase sculpted as a woman's face with flowing hair and flowers, held in a hand",
  },
  {
    title: "Vancouver & North Shore mountains",
    kind: "Topographic relief map",
    photo: "/work/vancouver-mountains-2.webp",
    alt: "3D-printed relief map of Vancouver with green mountains and blue water",
    video: "https://www.youtube.com/watch?v=pHTwqG2WMGA",
  },
  {
    title: "Terrain up close",
    kind: "Topographic relief map",
    photo: "/work/vancouver-mountains-3.webp",
    alt: "Angled view of the printed Vancouver relief map showing raised North Shore mountains",
  },
  {
    title: "PNW tree magnets",
    kind: "Multi-colour batch, one plate",
    photo: "/work/tree-magnets-plate.webp",
    alt: "A printer bed full of 3D-printed tree magnets in greens and browns: spruces, firs, maples, madrones and drooping hemlocks",
    gallery: true,
  },
  {
    title: "Tree magnet on the fridge",
    kind: "PNW tree magnets",
    photo: "/work/tree-magnet-fridge.webp",
    focus: "center 55%",
    alt: "A green and brown 3D-printed hemlock tree magnet holding a drawing on a stainless steel fridge",
    gallery: true,
  },
  {
    title: "Pocket capybaras",
    kind: "Print-in-place fidget",
    photo: "/work/pocket-capybaras.webp",
    alt: "Four 3D-printed brown capybara fidgets with orange balls on their heads, their jointed bodies wiggled into curves on a wooden desk",
  },
  {
    title: "Excavator bucket key holder",
    kind: "Branded two-colour gift",
    photo: "/work/excavator-bucket-key-holder.webp",
    alt: "Yellow 3D-printed excavator bucket key holder with SWC Southwest Contracting lettering and black teeth, mounted on a wall with keys hanging from it",
  },
  {
    title: "Media keys",
    kind: "Custom keycaps",
    photo: "/work/media-keys.webp",
    alt: "White 3D-printed previous, play/pause and next keycaps on a media controller, glowing pink from its backlight",
    wide: true,
  },
  {
    title: "Iris iPad holder",
    kind: "Two-colour design",
    photo: "/work/ipad-holder-iris.webp",
    focus: "center 45%",
    alt: "Black 3D-printed iPad holder with a white iris pattern and curved lines inlaid in its back",
  },
  {
    title: "Welsh dragon phone case",
    kind: "Custom two-colour case",
    photo: "/work/dragon-phone-case.webp",
    alt: "White 3D-printed phone case with a raised red Welsh dragon and red camera surround",
  },
  {
    title: "BONK bars",
    kind: "Two-colour merch batch",
    photo: "/work/bonk-bars.webp",
    alt: "Red and white 3D-printed candy-bar keychains with the BONK logo in several sizes",
  },
  {
    title: "Drying rack clips",
    kind: "Replacement part",
    photo: "/work/drying-rack-clips.webp",
    alt: "Purple 3D-printed replacement clip installed on a drying rack post, and two new clips beside the cracked white original",
    wide: true,
  },
  {
    title: "Multi-colour cosplay mask",
    kind: "Wearable prop",
    photo: "/work/mask.webp",
    alt: "3D-printed helmet-style mask in navy with a magenta faceplate and lavender cheek vents",
    video: "/work/mask.mp4",
  },
  {
    title: "Predator mask",
    kind: "Multi-colour wearable prop",
    photo: "/work/predator-mask.webp",
    focus: "center 62%",
    alt: "Cream 3D-printed Predator mask with navy weathering spots and white tusks, held in a hand",
  },
  {
    title: "Predator mask, side on",
    kind: "Colour painted in the print",
    photo: "/work/predator-mask-side.webp",
    alt: "Side view of the printed Predator mask showing navy and black camouflage printed into the cream surface",
  },
  {
    title: "Grinning cartoon mask",
    kind: "Multi-colour wearable prop",
    photo: "/work/grin-mask.webp",
    focus: "center 72%",
    alt: "Cream 3D-printed cartoon mask with red nose and cheeks, black eyebrows and a big white toothy grin",
    video: "/work/grin-mask.mp4",
  },
  {
    title: "Mascot phone stand",
    kind: "Multi-colour business gift",
    photo: "/work/mascot-phone-stand.webp",
    focus: "center 45%",
    alt: "3D-printed orange and white dog mascot in a black 5 Star hard hat and t-shirt on a branded base with a pen cup and card tray",
  },
  {
    title: "Mascot phone stand, in use",
    kind: "Holds a phone either way",
    photo: "/work/mascot-phone-stand-in-use.webp",
    alt: "The printed dog mascot holding a phone sideways in its paint scrapers, beside the pen cup and card tray",
  },
  {
    title: "Mascot, straight off the printer",
    kind: "Before the supports come off",
    photo: "/work/mascot-supports.webp",
    alt: "The dog mascot fresh from the printer, wrapped in tree-like support structures before cleanup",
  },
];

// The home page's Custom work (src/components/CustomWork.jsx): a square tile
// twice the size, four small ones, then two wide ones. Jobs made for someone,
// with no customer's name showing. What's in the shop isn't repeated here.
const from = (title, more) => ({ ...work.find((w) => w.title === title), ...more });
export const customWork = [
  from("Downtown Vancouver, framed", { title: "Downtown Vancouver, for a wall", focus: "center 40%" }),
  from("Drying rack clips", { title: "Clips for a drying rack", focus: "78% center" }),
  from("Media keys", { title: "Keycaps that light up" }),
  {
    title: "Unicycle stand",
    kind: "Holds an electric unicycle upright",
    photo: "/work/unicycle-stand.webp",
    focus: "center bottom",
    alt: "Black 3D-printed stand holding an electric unicycle upright on a wood floor",
  },
  from("Iris iPad holder"),
  from("Multi-colour cosplay mask", { title: "Cosplay mask", focus: "center 45%" }),
  from("Vancouver & North Shore mountains", { title: "North Shore relief map", focus: "center 52%" }),
];
