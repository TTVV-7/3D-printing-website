import { clsx } from "clsx";
import { Check } from "lucide-react";
import { FILAMENTS } from "./palette.js";

const LIGHT = new Set(["white", "yellow"]);

export function Swatches({ value, onPick, label, size = "md", any = true, anyLabel = "Any colour", isAllowed = () => true }) {
  const box = size === "sm" ? "h-7 w-7" : any ? "h-9 w-9" : "h-9 w-9 lg:h-8 lg:w-8";
  const values = Array.isArray(value) ? value : [value];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2 lg:gap-1.5">
      {FILAMENTS.map((s) => {
        const on = values.includes(s.key);
        const ok = on || isAllowed(s.key);
        return (
          <button
            key={s.key}
            type="button"
            aria-pressed={on}
            aria-label={s.name}
            title={s.name}
            disabled={!ok}
            onClick={() => onPick(s.key)}
            className={clsx(box, "grid place-items-center rounded-full ring-1 ring-inset ring-ink/15 transition", on && "outline outline-2 outline-offset-2 outline-flame", !ok && "cursor-not-allowed opacity-25")}
            style={{ background: s.hex }}
          >
            {on && <Check size={size === "sm" ? 13 : 16} strokeWidth={3} className={LIGHT.has(s.key) ? "text-ink" : "text-white"} />}
          </button>
        );
      })}
      {any && (
        <button
          type="button"
          aria-pressed={!values.some(Boolean)}
          onClick={() => onPick("")}
          className={clsx("rounded-full px-3 text-xs font-medium ring-1 ring-inset", size === "sm" ? "h-7" : "h-9", !values.some(Boolean) ? "bg-ink text-white ring-ink" : "bg-white text-ink/70 ring-ink/15 hover:ring-ink/40")}
        >
          {anyLabel}
        </button>
      )}
    </div>
  );
}
