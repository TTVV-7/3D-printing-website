import { priceLabel } from "./profile.js";

// The shop while it only has a few things in it: big cards, two across from md
// up. On the home page and /models/. `onOpen` opens a model without leaving the page.
export function ShopCards({ items, onOpen }) {
  return (
    <ul className="mt-8 grid gap-5 md:grid-cols-2 md:gap-6">
      {items.map((m) => (
        <li key={m.id}>
          <a
            href={`/models/${m.id}/`}
            onClick={(e) => {
              if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
              e.preventDefault();
              onOpen(m);
            }}
            className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ink/10 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-ink/5"
          >
            <img src={m.preview} alt={`${m.name}, 3D printed`} loading="lazy" className="aspect-[5/4] w-full object-cover" />
            <span className="flex flex-1 flex-col p-5 sm:p-6">
              <span className="font-display text-xl font-semibold leading-snug tracking-tight group-hover:underline group-hover:decoration-flame group-hover:underline-offset-4 sm:text-2xl">{m.name}</span>
              <span className="mt-2 block leading-relaxed text-ink/70">{m.about.match(/^[^.!?]*[.!?]/)[0]}</span>
              <span className="mt-auto block pt-4 text-lg font-semibold">{priceLabel(m)}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
