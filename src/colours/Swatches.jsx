import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { Check } from "lucide-react";
import { personalise as cfg } from "../../site.config.js";
import { perColour } from "../lib/colourPrice.js";
import { FILAMENTS, hexOf, isCustom, isLight, nameOf } from "./palette.js";

// The easiest colours for the shop, and so the first ones offered.
const BASICS = ["black", "white"];
const RAINBOW = "conic-gradient(#dc2626,#facc15,#16a34a,#06b6d4,#2563eb,#a855f7,#ec4899,#dc2626)";

// Any colour at all, from the browser's own picker. It's taken when they've
// settled on one ("change"), not at every step of the drag.
function CustomColour({ named, box, disabled, onPick }) {
  const input = useRef(null);
  const latest = useRef(onPick);
  latest.current = onPick;
  useEffect(() => {
    const el = input.current;
    const take = () => latest.current(el.value.toLowerCase());
    el.addEventListener("change", take);
    return () => el.removeEventListener("change", take);
  }, []);
  return (
    <label title="Another colour" className={clsx("relative focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-flame", named ? "flex flex-col items-center gap-1 rounded-lg px-0.5 py-1.5" : "rounded-full", disabled ? "opacity-25" : "cursor-pointer hover:bg-ink/5")}>
      <span className={clsx(box, "block rounded-full ring-1 ring-inset ring-ink/15")} style={{ background: RAINBOW }} />
      {named && <span className="text-[11px] leading-tight text-ink/65">Other</span>}
      <input ref={input} type="color" defaultValue="#ff88aa" disabled={disabled} aria-label="Another colour" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </label>
  );
}

// `size` is "named" (tiles with the colour's name), "md" (circles) or "sm"
// (small circles, the longer list behind a button). `also` keeps colours from
// the picker in the list when they're not the one selected.
export function Swatches({ value, onPick, label, size = "md", any = true, anyLabel = "Any colour", isAllowed = () => true, also = [], material }) {
  const [all, setAll] = useState(size !== "sm");
  const named = size === "named";
  const box = size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const values = Array.isArray(value) ? value : [value];
  const listed = FILAMENTS.map((f) => f.key);
  const shown = all ? listed : listed.filter((k, i) => i < cfg.filaments.length || values.includes(k));
  const keys = [...shown, ...new Set([...values, ...also].filter(isCustom))];
  const anyButton = any && (
    <button
      type="button"
      aria-pressed={!values.some(Boolean)}
      onClick={() => onPick("")}
      className={clsx("rounded-full px-3 text-xs font-medium ring-1 ring-inset", size === "sm" ? "h-7" : "h-9", !values.some(Boolean) ? "bg-ink text-white ring-ink" : "bg-white text-ink/70 ring-ink/15 hover:ring-ink/40")}
    >
      {anyLabel}
    </button>
  );
  return (
    <div role="group" aria-label={label}>
      {named && (
        <div className="mb-2 grid grid-cols-2 gap-1.5">
          {BASICS.map((key) => {
            const on = values.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                aria-label={nameOf(key)}
                disabled={!on && !isAllowed(key)}
                onClick={() => onPick(key)}
                className={clsx("flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 ring-inset transition disabled:opacity-40", on ? "bg-flame-100/60 ring-2 ring-flame" : "bg-paper/60 ring-ink/10 hover:ring-ink/30")}
              >
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full ring-1 ring-inset ring-ink/15" style={{ background: hexOf(key) }}>
                  {on && <Check size={14} strokeWidth={3} className={isLight(key) ? "text-ink" : "text-white"} />}
                </span>
                {nameOf(key)}
                <span className="ml-auto text-xs font-semibold text-flame">+$0</span>
              </button>
            );
          })}
        </div>
      )}
      {named && <p className="mb-1 mt-3 text-xs font-medium text-ink/60">Any other colour: +${perColour(material)} each, once per order</p>}
      <div className={named ? "grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-x-1 gap-y-0.5" : "flex flex-wrap items-center gap-2"}>
        {keys.filter((k) => !named || !BASICS.includes(k)).map((key) => {
          const on = values.includes(key);
          const ok = on || isAllowed(key);
          const name = nameOf(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              aria-label={name}
              title={name}
              disabled={!ok}
              onClick={() => onPick(key)}
              className={clsx(named ? "flex flex-col items-center gap-1 rounded-lg px-0.5 py-1.5 transition" : "rounded-full", named && ok && !on && "hover:bg-ink/5", !ok && "cursor-not-allowed opacity-25")}
            >
              <span className={clsx(box, "grid place-items-center rounded-full ring-1 ring-inset ring-ink/15", on && "outline outline-2 outline-offset-2 outline-flame")} style={{ background: hexOf(key) }}>
                {on && <Check size={size === "sm" ? 13 : 16} strokeWidth={3} className={isLight(key) ? "text-ink" : "text-white"} />}
              </span>
              {named && <span className={clsx("text-center text-[11px] leading-tight", on ? "font-semibold text-ink" : "text-ink/65")}>{isCustom(key) ? "Custom" : name}</span>}
            </button>
          );
        })}
        {!all && (
          <button type="button" onClick={() => setAll(true)} className="h-7 rounded-full bg-white px-3 text-xs font-medium text-ink/70 ring-1 ring-inset ring-ink/15 hover:ring-ink/40">
            More colours
          </button>
        )}
        {all && <CustomColour named={named} box={box} disabled={!isAllowed("#")} onPick={onPick} />}
        {!named && anyButton}
      </div>
      {named && any && <div className="mt-2.5">{anyButton}</div>}
    </div>
  );
}
