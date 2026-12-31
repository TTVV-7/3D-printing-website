import { site, reviews } from "../../site.config.js";
import { Logo } from "./Logo.jsx";
import { reopenConsent } from "../lib/consent.js";
import { cookieless } from "./ConsentAnalytics.jsx";
import { areaKeys, areaPath } from "../area/areas.js";

const LABELS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  makerworld: "MakerWorld",
  snapmaker: "Snapmaker Space",
  etsy: "Etsy",
};

// The site's main pages, linked from every page so search engines can find
// each one and see how the site fits together. (/bike/ is parked: still served,
// but not linked or in the sitemap.)
const PAGES = [
  { href: "/", label: "Home" },
  { href: "/custom/", label: "Custom 3D printing" },
  { href: "/stickers/", label: "Thermal stickers" },
  { href: "/models/", label: "Shop" },
  { href: "/gridfinity/", label: "Gridfinity" },
  { href: "/design/", label: "3D designer" },
  { href: "/gallery/", label: "Shared designs" },
  { href: "/guides/", label: "Guides" },
  { href: "/work/", label: "Projects" },
];

export function Footer({ home = "" }) {
  const socials = Object.entries(site.social).filter(([, href]) => href);

  return (
    <footer className="bg-ink text-white/60">
      <div className="container-page flex flex-col gap-8 py-12 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo className="text-white" />
          <p className="mt-2 text-sm">
            Custom 3D printing · <a href="/3d-printing/canada/" className="hover:text-white">shipped across Canada</a> · free pickup in{" "}
            {/* The pickup-area pages (src/area), linked so search engines find them. */}
            {areaKeys.map((k, i) => (
              <span key={k}>
                {i > 0 && (i === areaKeys.length - 1 ? " and " : ", ")}
                <a href={areaPath(k)} className="hover:text-white">
                  {site.pickupSpots.find((s) => s.key === k).name}
                </a>
              </span>
            ))}
          </p>
          <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Pages">
            {PAGES.map(({ href, label }) => (
              <a key={href} href={href} className="hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        </div>

        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Social and contact">
          {site.email && (
            <a href={`mailto:${site.email}`} className="hover:text-white">
              {site.email}
            </a>
          )}
          {socials.map(([key, href]) => (
            <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              {LABELS[key] || key}
            </a>
          ))}
          {reviews.googleReviewUrl && (
            <a href={reviews.googleReviewUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Leave a review
            </a>
          )}
          <a href={`${home}#quote`} className="text-flame hover:text-white">
            Get a quote
          </a>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-5 text-xs text-white/40">
          <p>
            © {/* The build's year in the prerendered page; the visitor's after hydration. */}
            <span suppressHydrationWarning>{new Date().getFullYear()}</span> {site.name}. Printed in Vancouver.
          </p>
          {!cookieless && (
            <button type="button" onClick={reopenConsent} className="hover:text-white">
              Cookie settings
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
