// The three-line menu (src/components/Header.jsx), on every page. All of it is
// in the page's HTML, open or closed, so search engines can follow each link.
// src/menu.test.js checks that every address here is a real page.
import { CATEGORIES, profile } from "./models/profile.js";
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

export const menu = [
  ...CATEGORIES.map((c) => ({
    title: c.name,
    href: `/models/?category=${c.slug}`,
    links: [
      ...profile
        .filter((m) => m.show && m.collection === c.name)
        .map((m) => ({ href: `/models/${m.id}/`, label: m.name })),
      ...(c.slug === "storage" ? [{ href: "/gridfinity/", label: "Gridfinity bins and baseplates" }] : []),
    ],
  })),
  {
    title: "Custom work",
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
    ],
  },
  {
    title: "Pickup and shipping",
    links: [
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
