import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";

// Full-screen view of one Recent work photo: swipe or use the arrows (and the
// keyboard's) to move through the gallery, Esc or the X to close. "Get one like
// this" fills in the quote form with the piece and scrolls to it, the same way
// the models page's "Get this printed" does (QuoteForm reads quote-prefill).
// Pages without the quote form pass quote={false} to leave that button out.
export function WorkViewer({ items, index, onIndex, onClose, quote = true }) {
  const item = items[index];
  const touch = useRef(null);
  const closeRef = useRef(null);
  const count = items.length;
  const go = (step) => onIndex((index + step + count) % count);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  // Lock the page behind, and give focus to the dialog for keyboard users.
  useEffect(() => {
    const before = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  // Load the photos either side, so moving through is instant.
  useEffect(() => {
    for (const step of [1, -1]) new Image().src = items[(index + step + count) % count].photo;
  }, [index, items, count]);

  const getOne = () => {
    const details = `I'd like something like the "${item.title}" (${item.kind}) from your Recent work. What I have in mind: `;
    try {
      sessionStorage.setItem("quote-prefill", JSON.stringify({ details }));
    } catch {
      // No storage: the quote form opens empty.
    }
    onClose();
    // QuoteForm listens for this when it's already on the page.
    dispatchEvent(new Event("quote:prefill"));
    document.getElementById("quote")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-white backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex items-center justify-between p-4 sm:p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-white/60">
          {index + 1} / {count}
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20"
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        <img
          key={item.photo}
          src={item.photo}
          alt={item.alt}
          className="max-h-full max-w-full rounded-2xl object-contain"
        />
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:left-6 sm:flex"
              aria-label="Previous photo"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:right-6 sm:flex"
              aria-label="Next photo"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-widest text-white/60">{item.kind}</p>
          <p className="font-display text-2xl font-semibold leading-tight">{item.title}</p>
          {item.story && <p className="mt-2 leading-relaxed text-white/75">{item.story}</p>}
        </div>
        <div className="flex flex-none gap-2">
          {item.video && (
            <a
              href={item.video}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline-light"
              aria-label={`Watch a video of ${item.title}`}
            >
              <Play size={16} fill="currentColor" /> Video
            </a>
          )}
          {quote && (
            <button type="button" onClick={getOne} className="btn-primary">
              Get one like this
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
