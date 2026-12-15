import { useEffect, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { track } from "@vercel/analytics";

// The launch banner for the free editor at /design: a thin strip above the
// header on every page that has one, until UNTIL or until it's closed (the
// close is remembered in this browser). It folds away once the page scrolls,
// so it only costs room at the top. Header.jsx places it and pads the page
// by BANNER_HEIGHT while it shows.
export const UNTIL = "2027-02-01";
export const BANNER_HEIGHT = 36;
const KEY = "py-launch-banner-closed";

export function useLaunchBanner() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let closed = false;
    try {
      closed = localStorage.getItem(KEY) === "1";
    } catch {}
    setShown(!closed && new Date() < new Date(UNTIL));
  }, []);
  const close = () => {
    setShown(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };
  return [shown, close];
}

export function LaunchBanner({ onClose, folded }) {
  return (
    <div
      className="overflow-hidden bg-flame text-white transition-[height] duration-300"
      style={{ height: folded ? 0 : BANNER_HEIGHT }}
      aria-hidden={folded || undefined}
    >
      <div className="container-page flex h-9 items-center justify-center gap-2 text-[13px] font-medium sm:text-sm">
        <a
          href="/design/"
          onClick={() => track("Launch banner")}
          tabIndex={folded ? -1 : undefined}
          className="flex min-w-0 items-center gap-1.5 hover:underline"
        >
          <span className="rounded-full bg-white px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-flame">New</span>
          <span className="truncate">
            A free 3D modeller in your browser<span className="hidden sm:inline">. No account, works on your phone.</span>
          </span>
          <span className="flex flex-shrink-0 items-center gap-0.5 font-semibold">
            Try it <ArrowRight size={14} />
          </span>
        </a>
        <button
          type="button"
          onClick={onClose}
          tabIndex={folded ? -1 : undefined}
          className="-mr-1 ml-1 flex-shrink-0 rounded p-1 text-white/80 hover:bg-white/15 hover:text-white"
          aria-label="Close the banner"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
