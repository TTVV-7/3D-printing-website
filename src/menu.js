// The three-line menu (src/components/Header.jsx), on every page. All of it is
// in the page's HTML, open or closed, so search engines can follow each link.
// src/menu.test.js checks that every address here is a real page.
import { inShop, shopCategories, SMALL_SHOP } from "./models/profile.js";
import { site, reviews } from "../site.config.js";

// Always open at the top of the menu; the groups below fold away.
export const top = [
  { href: "/#reviews", label: "Reviews" },
  { href: "/gallery/", label: "Gallery" },
  { href: "/#about", label: "About" },
  { href: "/custom/#services", label: "What it costs" },
  { href: "/#materials", label: "Materials and colours" },
  { href: "/design/", label: "Free 3D designer" },
];

const gridfinity = { href: "/gridfinity/", label: "Gridfinity bins and baseplates" };
const modelLink = (m) => ({ href: `/models/${m.id}/`, label: m.name });

export const menu = [
  ...(SMALL_SHOP ? [{ title: "Shop", href: "/models/", links: inShop.map(modelLink) }] : []),
  ...shopCategories.map((c) => ({
    title: c.name,
    href: c.path,
    links: [
      ...inShop.filter((m) => m.collection === c.name).map(modelLink),
    ],
  })),
  {
    title: "Made to order",
    href: "/custom/",
    links: [
      { href: "/custom/phone-cases/", label: "Phone cases" },
      { href: "/custom/keycaps/", label: "Keycaps" },
      { href: "/custom/fridge-magnets/", label: "Fridge magnets" },
      { href: "/custom/keychains/", label: "Keychains" },
      { href: "/custom/pet-tags/", label: "Pet tags" },
      { href: "/custom/business-gifts/", label: "Business gifts and merch" },
      { href: "/custom/relief-maps/", label: "Relief maps" },
      { href: "/custom/building-models/", label: "Building models" },
      { href: "/custom/prototypes/", label: "Prototypes" },
      { href: "/custom/mounts-and-stands/", label: "Mounts and stands" },
      { href: "/custom/game-pieces/", label: "Board game pieces" },
      { href: "/custom/signs/", label: "Signs and nameplates" },
      { href: "/custom/small-batches/", label: "Small batches" },
      gridfinity,
    ],
  },
  {
    title: "Past projects",
    href: "/work/",
    links: [
      { href: "/work/vancouver-relief-map/", label: "Vancouver relief map" },
      { href: "/work/downtown-vancouver-city-model/", label: "Downtown Vancouver model" },
      { href: "/work/cosplay-masks/", label: "Cosplay masks" },
      { href: "/work/pnw-tree-magnets/", label: "Tree magnets" },
      { href: "/work/mascot-phone-stand/", label: "Mascot phone stand" },
      { href: "/work/pocket-capybaras/", label: "Pocket capybaras" },
    ],
  },
  {
    title: "Guides",
    href: "/guides/",
    links: [
      { href: "/guides/3d-printing-cost-canada/", label: "What 3D printing costs in Canada" },
      { href: "/guides/pla-vs-petg-vs-tpu/", label: "PLA, PETG or TPU" },
      { href: "/guides/multi-colour-3d-printing/", label: "Printing in several colours" },
      { href: "/guides/what-file-to-send/", label: "What file to send" },
      { href: "/guides/how-long-does-3d-printing-take/", label: "How long printing takes" },
      { href: "/guides/3d-printing-replacement-parts/", label: "Replacement parts" },
      { href: "/guides/free-online-cad-for-3d-printing/", label: "Free online CAD" },
      { href: "/guides/0-2mm-vs-0-4mm-nozzle/", label: "0.2 mm or 0.4 mm nozzle" },
      { href: "/guides/biggest-3d-print-size/", label: "How big a print can be" },
      { href: "/guides/how-strong-are-3d-prints/", label: "How strong prints are" },
      { href: "/guides/3d-print-surface-finish/", label: "What prints look like" },
      { href: "/guides/3d-prints-outdoors-and-in-cars/", label: "Prints outdoors and in cars" },
      { href: "/guides/are-3d-prints-food-safe/", label: "Are prints food safe" },
      { href: "/guides/how-to-measure-a-part/", label: "How to measure a part" },
      { href: "/guides/find-3d-models-to-print/", label: "Where to find 3D models" },
      { href: "/guides/fix-stl-files/", label: "Fixing an STL file" },
      { href: "/guides/logo-to-3d-print/", label: "Logo or drawing to print" },
      { href: "/guides/3d-printed-gift-ideas/", label: "Gift ideas" },
      { href: "/guides/when-not-to-3d-print/", label: "When not to 3D print" },
    ],
  },
  {
    title: "Pickup and shipping",
    links: [
      { href: "/3d-printing/canada/", label: "3D printing anywhere in Canada" },
      { href: "/3d-printing/vancouver/", label: "Pickup in Vancouver" },
      { href: "/3d-printing/burnaby/", label: "Pickup in Burnaby" },
      { href: "/guides/shipping-3d-prints-across-canada/", label: "Shipping across Canada" },
    ],
  },
  {
    title: "Elsewhere",
    links: [
      { href: "/work/#videos", label: "Videos of prints" },
      site.social.youtube && { href: site.social.youtube, label: "YouTube channel" },
      site.social.makerworld && { href: site.social.makerworld, label: "Models on MakerWorld" },
      reviews.googleReviewUrl && { href: reviews.googleReviewUrl, label: "Leave a review" },
    ].filter(Boolean),
  },
];
