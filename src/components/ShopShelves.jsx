import { CATEGORIES, profile } from "../models/profile.js";

// The home page's shop: one shelf per category, read from the shop's own list
// (src/models/profile.js), so a new model, price or category there shows up
// here too. Pieces built on other people's characters stay on the shop page,
// and so does the older of two near-identical key holders.
const NOT_HERE = new Set(["keyholders-bucket", "good-kid-figurine", "predator-badlands-sword", "predator-badlands-mask"]);
const PER_SHELF = 4;

const shelves = CATEGORIES.map((c) => {
  const all = profile.filter((m) => m.show && m.collection === c.name);
  return { ...c, count: all.length, items: all.filter((m) => m.preview && !NOT_HERE.has(m.id)).slice(0, PER_SHELF) };
}).filter((s) => s.items.length);

export function ShopShelves() {
  return (
    <section id="shop" className="bg-paper-dark py-14 sm:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Shop</h2>
            <p className="mt-2 text-ink/70 sm:text-lg">My own designs, made to order in the colours you pick.</p>
          </div>
          <a href="/models/" className="btn-outline-dark">See the whole shop</a>
        </div>

        {shelves.map((s) => (
          <div key={s.slug} className="mt-9">
            <div className="flex items-baseline justify-between gap-4 border-t border-ink/15 pt-4">
              <h3 className="text-xl font-semibold sm:text-2xl">{s.name}</h3>
              <a href={`/models/?category=${s.slug}`} aria-label={`See all ${s.count} in ${s.name}`} className="flex-none py-1 text-sm font-medium underline decoration-flame underline-offset-4 hover:text-flame-600 sm:text-base">
                See all {s.count}
              </a>
            </div>
            {/* Slides sideways on phones; four across from md up. */}
            <ul className="-mx-4 mt-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
              {s.items.map((m) => (
                <li key={m.id} className="w-[43vw] max-w-[13rem] flex-none snap-start md:w-auto md:max-w-none">
                  <a href={`/models/${m.id}/`} className="group block">
                    <img src={m.preview} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-white object-cover" />
                    <span className="mt-2.5 block font-medium leading-snug group-hover:underline group-hover:decoration-flame group-hover:underline-offset-4">{m.name}</span>
                    <span className="mt-0.5 block text-ink/65">{m.price ? `$${m.price}` : "Ask for a price"}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
