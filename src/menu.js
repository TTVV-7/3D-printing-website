// The three-line menu (src/components/Header.jsx), on every page. All of it is
// in the page's HTML, open or closed, so search engines can follow each link.
// src/menu.test.js checks that every address here is a real page.
import { CATEGORIES, profile } from "./models/profile.js";
import { site, reviews } from "../site.config.js";

// Left out of the menu: pieces built on other people's characters and artwork.
const SKIP = new Set(["good-kid-figurine", "predator-badlands-sword", "predator-badlands-mask"]);

export const menu = [
  ...CATEGORIES.map((c) => ({
    title: c.name,
    href: `/models/?category=${c.slug}`,
    links: [
      ...profile
        .filter((m) => m.show && m.collection === c.name && !SKIP.has(m.id))
        .map((m) => ({ href: `/models/${m.id}/`, label: m.name })),
      ...(c.slug === "storage" ? [{ href: "/gridfinity/", label: "Gridfinity bins and baseplates" }] : []),
    ],
  })),
  {
    title: "Custom projects",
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
    title: "About",
    href: "/#about",
    links: [
      { href: "/#about", label: "Who prints your order" },
      { href: "/#reviews", label: "Reviews" },
      { href: "/#services", label: "What it costs" },
      { href: "/#materials", label: "Materials and colours" },
      site.social.youtube && { href: site.social.youtube, label: "Videos on YouTube" },
      site.social.makerworld && { href: site.social.makerworld, label: "Models on MakerWorld" },
      reviews.googleReviewUrl && { href: reviews.googleReviewUrl, label: "Leave a review" },
    ].filter(Boolean),
  },
];
