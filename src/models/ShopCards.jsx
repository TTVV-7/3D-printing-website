import { ShoppingBag } from "lucide-react";
import { track } from "@vercel/analytics";
import { priceLabel } from "./profile.js";

// The way to buy a model that has an Etsy listing (`etsy` in profile.js).
export function EtsyButton({ model }) {
  return (
    <a
      href={model.etsy}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track("Buy on Etsy", { model: model.id })}
      aria-label={`Buy on Etsy: ${model.name}`}
      className="btn-primary flex-none"
    >
      <ShoppingBag size={16} /> Buy on Etsy
    </a>
  );
}

// The shop while it only has a few things in it: big cards, two across from md
// up. On the home page and /models/. `onOpen` opens a model without leaving the page.
export function ShopCards({ items, onOpen }) {
  return (
    <ul className="mt-8 grid gap-5 md:grid-cols-2 md:gap-6">
      {items.map((m) => (
        <li key={m.id} className="flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ink/10">
          <a
            href={`/models/${m.id}/`}
            onClick={(e) => {
              if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
              e.preventDefault();
              onOpen(m);
            }}
            className="group block flex-1"
          >
            <img src={m.preview} alt={`${m.name}, 3D printed`} loading="lazy" className="aspect-[5/4] w-full object-cover" />
            <span className="block px-5 pt-5 sm:px-6 sm:pt-6">
              <span className="block font-display text-xl font-semibold leading-snug tracking-tight group-hover:underline group-hover:decoration-flame group-hover:underline-offset-4 sm:text-2xl">{m.name}</span>
              <span className="mt-2 block leading-relaxed text-ink/70">{m.about.match(/^[^.!?]*[.!?]/)[0]}</span>
            </span>
          </a>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-5 sm:p-6 sm:pt-5">
            <p className="text-lg font-semibold">{priceLabel(m)}</p>
            {m.etsy && <EtsyButton model={m} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
