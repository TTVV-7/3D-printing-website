import { useEffect, useState } from "react";
import { Menu, Sparkles, UserRound, X } from "lucide-react";
import { clsx } from "clsx";
import { Logo } from "./Logo.jsx";
import { hasReviews } from "./Reviews.jsx";

// Customer accounts: Cloudflare build only (see src/account/client.js).
const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === "1";

const NAV = [
  { href: "/design/", label: "Design your own" },
  { href: "/gallery/", label: "Gallery" },
  { href: "#services", label: "Pricing" },
  { href: "#work", label: "Work" },
  // wide: left out of the bar between md and lg, where it would wrap; still in the phone menu.
  { href: "#materials", label: "Materials", wide: true },
  { href: "/models/", label: "Shop" },
  hasReviews && { href: "#reviews", label: "Reviews", wide: true },
].filter(Boolean);

// On other pages (home="/") the section links point back at the home page.
const link = (home, href) => (href.startsWith("#") ? home + href : href);

export function Header({ home = "" }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={clsx(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        scrolled || open || home ? "bg-ink/95 backdrop-blur border-b border-white/10" : "bg-transparent",
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-4 text-white">
        <a href={home || "#top"} aria-label="Print Yours home">
          <Logo />
        </a>

        <nav className="hidden md:flex items-center gap-5 xl:gap-7 text-sm text-white/75" aria-label="Main">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={link(home, n.href)}
              // The Design your own button takes over on wide screens.
              className={clsx(
                "whitespace-nowrap hover:text-white transition-colors",
                n.href === "/design/" && "lg:hidden",
                n.wide && "hidden lg:inline",
              )}
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a href="/design/" className="btn-outline-light h-10 whitespace-nowrap px-5 text-sm hidden lg:inline-flex">
            <Sparkles size={15} className="text-flame" /> Design your own
          </a>
          {ACCOUNTS && (
            <a href="/account/" aria-label="Your account and orders" title="Your account and orders" className="hidden h-10 w-10 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white md:inline-flex">
              <UserRound size={19} />
            </a>
          )}
          <a href={link(home, "#quote")} className="btn-primary h-9 whitespace-nowrap px-4 text-sm sm:h-10 sm:px-5">
            {/* Short on phones and beside the tablet nav bar, where the full label won't fit. */}
            <span className="sm:hidden md:inline lg:hidden">Quote</span>
            <span className="hidden sm:inline md:hidden lg:inline">Get a free quote</span>
          </a>
          <button
            type="button"
            className="md:hidden p-2 -mr-2 rounded-lg hover:bg-white/10"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="md:hidden container-page pb-5 flex flex-col gap-1 text-white" aria-label="Mobile">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={link(home, n.href)}
              onClick={() => setOpen(false)}
              className="py-2.5 text-lg font-display border-b border-white/10 last:border-0"
            >
              {n.label}
            </a>
          ))}
          {ACCOUNTS && (
            <a href="/account/" onClick={() => setOpen(false)} className="py-2.5 text-lg font-display">
              Your account &amp; orders
            </a>
          )}
        </nav>
      )}
    </header>
  );
}
