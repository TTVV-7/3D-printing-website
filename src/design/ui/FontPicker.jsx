// The typeface picker: each face's name set in that face (specimens.json,
// written by scripts/font-specimens.mjs), in the groups the keyring designer
// has always used, with the letter height each needs on a keyring.

import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { Check, ChevronDown } from "lucide-react";
import { FACES, FACE_GROUPS, faceOf } from "../text/faces.js";
import { Label } from "./fields.jsx";

// The specimens load once, the first time a picker shows.
let loading = null;
function useSpecimens() {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    loading ??= import("../text/specimens.json").then((m) => m.default);
    loading.then((s) => live && setData(s), () => {});
    return () => {
      live = false;
    };
  }, []);
  return data;
}

// Room above the capitals (40 units tall) and below the baseline.
const TOP = -54, HEIGHT = 70;

export function Specimen({ specimens, face, height = 24, className }) {
  const s = specimens?.[face];
  if (!s) return <span className={clsx("truncate text-sm", className)}>{faceOf(face).label}</span>;
  return (
    <svg
      viewBox={`${s.x - 2} ${TOP} ${s.w + 4} ${HEIGHT}`}
      height={height}
      width={(height * (s.w + 4)) / HEIGHT}
      role="img"
      aria-label={faceOf(face).label}
      className={clsx("flex-shrink-0 overflow-visible fill-current", className)}
    >
      <path d={s.d} />
    </svg>
  );
}

export function FontField({ label, value, onChange, keyring = false }) {
  const specimens = useSpecimens();
  const [open, setOpen] = useState(false);
  const list = useRef(null);
  const face = faceOf(value);
  useEffect(() => {
    if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "center" });
  }, [open]);
  return (
    <div className="space-y-1">
      {label && <Label>{label}</Label>}
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${label}: ${face.label}`}
        onClick={() => setOpen(!open)}
        className={clsx("flex w-full items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 text-ink transition", open ? "border-flame ring-2 ring-flame/20" : "border-ink/15 hover:border-ink/30")}
      >
        <Specimen specimens={specimens} face={value} height={22} />
        <span className="ml-auto text-xs text-ink/50">{face.label}</span>
        <ChevronDown size={15} className={clsx("flex-shrink-0 text-ink/40 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div ref={list} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto overscroll-contain rounded-lg border border-ink/10 bg-white shadow-sm">
          {FACE_GROUPS.map((group) => (
            <div key={group} role="group" aria-label={group}>
              <div className="sticky top-0 z-10 bg-white/95 px-2.5 pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink/40 backdrop-blur">{group}</div>
              {Object.entries(FACES).filter(([, f]) => f.group === group).map(([key, f]) => (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={key === value}
                  title={f.note}
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                  className={clsx("flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-ink transition hover:bg-flame/[0.07]", key === value && "bg-flame/10")}
                >
                  <Specimen specimens={specimens} face={key} height={24} />
                  <span className="ml-auto flex items-center gap-1.5 text-[10px] text-ink/45">
                    {keyring && <span className="font-mono">{f.minCap} mm+</span>}
                    {key === value && <Check size={13} className="text-flame" />}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
