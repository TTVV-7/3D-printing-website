import { useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import { clsx } from "clsx";
import { customWork } from "../work.js";
import { WorkViewer } from "./WorkViewer.jsx";

// Custom jobs on the home and Custom pages (customWork in src/work.js). The first photo
// is a double-size tile. Tapping one opens it full screen.
export function CustomWork({ home = true }) {
  const [open, setOpen] = useState(null);
  return (
    <section id="work" className="py-14 sm:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Custom work</h2>
            <p className="mt-2 text-ink/70 sm:text-lg">One-offs, spare parts and gifts made from someone's idea.</p>
          </div>
          {home ? (
            <a href="/custom/" className="btn-outline-dark">More about custom work</a>
          ) : (
            <a href="/work/" className="inline-flex items-center gap-1.5 py-2 font-medium underline decoration-flame underline-offset-4 hover:text-flame-600">
              How they were made
            </a>
          )}
        </div>

        <ul className="mt-7 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {customWork.map((item, i) => (
            <li key={item.title} className={clsx(i === 0 && "col-span-2 row-span-2", i > 4 && "lg:col-span-2")}>
              <button
                type="button"
                onClick={() => setOpen(i)}
                className={clsx("relative block h-full w-full overflow-hidden rounded-xl bg-ink text-left focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-flame", i > 4 ? "aspect-square lg:aspect-[2/1]" : "aspect-square")}
                aria-label={`Open photo: ${item.title}`}
              >
                <img
                  src={item.photo}
                  alt={item.alt}
                  loading="lazy"
                  style={item.focus ? { objectPosition: item.focus } : undefined}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-ink/85 to-transparent px-3 pb-2.5 pt-10 text-sm font-medium leading-tight text-white sm:px-4 sm:pb-3 sm:text-base">
                  {item.title}
                  {item.video && <Play size={16} fill="currentColor" className="mb-0.5 flex-none" aria-label="Has a video" />}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <a href="#quote" className="btn-primary self-start">Start yours</a>
          <a href="/design/" className="inline-flex items-center gap-1.5 text-ink/75 hover:text-ink">
            Or draw it yourself in the free 3D designer <ArrowRight size={16} className="text-flame" />
          </a>
        </div>
      </div>
      {open !== null && <WorkViewer items={customWork} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}
