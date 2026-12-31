import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, UserRound, X } from "lucide-react";
import { clsx } from "clsx";
import { menu, top } from "../menu.js";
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

// One group in the side panel: its links fold away under the title.
function Group({ title, href, links, onFollow }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-b border-white/10">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3.5 text-left font-medium hover:text-flame"
      >
        {title}
        <ChevronDown size={18} className={clsx("text-white/50 transition-transform", open && "rotate-180")} />
      </button>
      <ul className={clsx("pb-3", !open && "hidden")}>
        {href && (
          <li>
            <a href={href} onClick={onFollow} className="block py-2 pl-3 leading-snug text-white/75 hover:text-white">See all</a>
          </li>
        )}
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} onClick={onFollow} className="block py-2 pl-3 leading-snug text-white/75 hover:text-white">{l.label}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Custom and Shop on the bar, everything else in a side panel behind the
// three-line button (src/menu.js). `home` is "/" on every page but the home page.
export function Header({ home = "", news = true }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const panel = useRef(null);
  const [launch, closeBanner] = useLaunchBanner();
  // The home and Custom pages start with the file box, so nothing goes above it.
  const banner = launch && news && Boolean(home);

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
    // Once it's visible: a hidden element can't take the focus.
    const focus = setTimeout(() => panel.current?.focus(), 60);
    const onKey = (e) => {
      // Tab goes round inside the panel.
      if (e.key === "Tab") {
        const all = [...panel.current.querySelectorAll("a, button")].filter((x) => x.offsetParent);
        const [first, last] = [all[0], all.at(-1)];
        if (e.shiftKey ? document.activeElement === first || document.activeElement === panel.current : document.activeElement === last) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
        return;
      }
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(focus);
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const main = "rounded-lg px-2.5 py-2 font-semibold hover:bg-white/10 max-[389px]:px-1.5 sm:px-3";

  return (
    <>
    <header
      className={clsx(
        "fixed inset-x-0 top-0 z-50 text-white transition-colors duration-300",
        scrolled || home ? "border-b border-white/10 bg-ink/95 backdrop-blur" : "bg-transparent",
      )}
    >
      {banner && <LaunchBanner onClose={closeBanner} folded={scrolled} />}
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-6">
          <a href={home || "#top"} onClick={close} aria-label="Print Yours home">
            {/* Smaller on narrow phones, so the bar fits. */}
            <Logo className="max-[389px]:gap-1.5 max-[389px]:[&>svg:first-child]:h-7 max-[389px]:[&>svg:last-child]:h-[13px]" />
          </a>
          <nav className="flex items-center text-[15px] sm:text-lg" aria-label="Main">
            <a href="/custom/" className={main}>Custom</a>
            <a href="/models/" className={main}>Shop</a>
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
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>
        </div>
      </div>
    </header>

    {/* The side panel. Always in the page, so search engines see every link.
        Outside the bar: its blur would trap a fixed panel inside it. */}
    <div className={clsx("fixed inset-0 z-[58] text-white transition-[visibility] duration-300", !open && "invisible")}>
      <div aria-hidden onClick={close} className={clsx("absolute inset-0 bg-ink/60 transition-opacity duration-300", !open && "opacity-0")} />
      <div
        ref={panel}
        id="site-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        className={clsx(
          "absolute inset-y-0 right-0 w-[min(24rem,88vw)] overflow-y-auto overscroll-contain bg-ink px-5 pb-10 shadow-2xl ring-1 ring-white/10 transition-transform duration-300 focus:outline-none sm:px-7",
          !open && "translate-x-full",
        )}
      >
        <div className="sticky top-0 -mx-5 flex h-16 items-center justify-between bg-ink px-5 sm:-mx-7 sm:px-7">
          <span className="font-display text-lg font-semibold">Menu</span>
          <button
            type="button"
            onClick={() => { close(); button.current?.focus(); }}
            aria-label="Close menu"
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"
          >
            <X size={24} />
          </button>
        </div>
        <nav aria-label="All pages">
          <div className="grid grid-cols-2 gap-2.5">
            {[["/custom/", "Custom"], ["/models/", "Shop"]].map(([href, label]) => (
              <a key={href} href={href} onClick={close} className="rounded-xl bg-white/10 px-4 py-3.5 text-center font-display text-lg font-semibold hover:bg-flame">{label}</a>
            ))}
          </div>
          <ul className="border-b border-white/10 py-4">
            {top.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={close} className="block py-2 text-lg hover:text-flame">{l.label}</a>
              </li>
            ))}
            {ACCOUNTS && (
              <li>
                <a href="/account/" className="flex items-center gap-2 py-2 text-lg hover:text-flame"><UserRound size={19} /> Your account and orders</a>
              </li>
            )}
          </ul>
          {menu.map((g) => <Group key={g.title} {...g} onFollow={close} />)}
        </nav>
      </div>
    </div>
    </>
  );
}
