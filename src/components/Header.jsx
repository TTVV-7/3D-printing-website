import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, UserRound, X } from "lucide-react";
import { clsx } from "clsx";
import { menu } from "../menu.js";
import { Logo } from "./Logo.jsx";
import { BANNER_HEIGHT, LaunchBanner, useLaunchBanner } from "./LaunchBanner.jsx";

// Customer accounts: Cloudflare build only (see src/account/client.js).
const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === "1";

// The editor is free for good, so its links carry a small tag.
export function FreeTag({ className }) {
  return (
    <span className={clsx("rounded-full bg-flame/15 px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-flame", className)}>
      Free
    </span>
  );
}

// One menu column. On phones its links fold away under the title.
function Group({ title, href, links, onFollow }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-b border-white/10 md:border-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3.5 text-left font-display text-lg font-semibold md:hidden"
      >
        {title}
        <ChevronDown size={18} className={clsx("text-white/50 transition-transform", open && "rotate-180")} />
      </button>
      <h2 className="hidden font-display font-semibold md:block">
        {href ? <a href={href} onClick={onFollow} className="hover:underline hover:decoration-flame hover:underline-offset-4">{title}</a> : title}
      </h2>
      <ul className={clsx("pb-4 md:block md:pb-0 md:pt-2", !open && "hidden")}>
        {href && !links.some((l) => l.href === href) && (
          <li className="md:hidden">
            <a href={href} onClick={onFollow} className="block py-2 text-white/75 hover:text-white">See all</a>
          </li>
        )}
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} onClick={onFollow} className="block py-2 leading-snug text-white/75 hover:text-white md:py-1 md:text-sm">{l.label}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Shop and Custom on the left, everything else behind the three-line button
// (src/menu.js). `home` is "/" on every page but the home page.
export function Header({ home = "" }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const [launch, closeBanner] = useLaunchBanner();
  // The home page starts with the file box, so nothing goes above it there.
  const banner = launch && Boolean(home);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // While the banner shows, push the page down by its height so it covers nothing.
  useEffect(() => {
    document.body.style.paddingTop = banner ? `${BANNER_HEIGHT}px` : "";
    return () => {
      document.body.style.paddingTop = "";
    };
  }, [banner]);

  // While the menu is open the page behind stays put, and Esc closes it.
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const main = "rounded-lg px-2.5 py-2 font-medium hover:bg-white/10 max-[389px]:px-1.5 sm:px-3";

  return (
    <header
      className={clsx(
        "fixed inset-x-0 top-0 z-50 text-white transition-colors duration-300",
        open ? "bg-ink" : scrolled || home ? "border-b border-white/10 bg-ink/95 backdrop-blur" : "bg-transparent",
      )}
    >
      {banner && <LaunchBanner onClose={closeBanner} folded={scrolled && !open} />}
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-6">
          <a href={home || "#top"} onClick={close} aria-label="Print Yours home">
            {/* Smaller on narrow phones, so the bar fits. */}
            <Logo className="max-[389px]:gap-1.5 max-[389px]:[&>svg:first-child]:h-7 max-[389px]:[&>svg:last-child]:h-[13px]" />
          </a>
          <nav className="flex items-center text-[15px] sm:text-base" aria-label="Main">
            <a href="/models/" className={main}>Shop</a>
            <a href={`${home}#work`} onClick={close} className={main}>Custom</a>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          {ACCOUNTS && (
            <a href="/account/" aria-label="Your account and orders" title="Your account and orders" className="hidden h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 sm:inline-flex">
              <UserRound size={20} />
            </a>
          )}
          <button
            ref={button}
            type="button"
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Always in the page, so search engines see every link. */}
      <nav
        id="site-menu"
        aria-label="All pages"
        className={clsx("max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-white/10 bg-ink", !open && "hidden")}
      >
        <div className="container-page pb-8 pt-2 md:grid md:grid-cols-4 md:gap-x-8 md:gap-y-9 md:py-9">
          {menu.map((g) => <Group key={g.title} {...g} onFollow={close} />)}
          {ACCOUNTS && (
            <a href="/account/" className="flex items-center gap-2 py-4 font-display text-lg font-semibold sm:hidden">
              <UserRound size={19} /> Your account and orders
            </a>
          )}
        </div>
      </nav>
    </header>
  );
}
