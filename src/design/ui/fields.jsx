// The inspector's inputs: numbers in millimetres (typed, nudged with the
// arrow keys, or worked out: "20+2.5" or "60/4"), choices, switches and the
// filament swatches.

import { useEffect, useId, useRef, useState } from "react";
import { clsx } from "clsx";
import { evalNumber } from "./numbers.js";

const show = (v, digits = 2) => (v === null || v === undefined || Number.isNaN(v) ? "" : String(Math.round(v * 10 ** digits) / 10 ** digits));

export function Label({ children, htmlFor, hint }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-medium text-ink/60">
      {children}
      {hint && <span className="font-normal text-ink/40"> {hint}</span>}
    </label>
  );
}

// A number field. `value` null shows the placeholder (a default); `onChange`
// gets the number (or null if cleared and `clearable`).
export function NumberField({ label, value, onChange, unit = "mm", min = -Infinity, max = Infinity, step = 1, placeholder, hint, clearable = false, digits = 2, compact = false, autoFocus = false, ariaLabel }) {
  const id = useId();
  const [text, setText] = useState(show(value, digits));
  const [bad, setBad] = useState(false);
  const focused = useRef(false);
  // Enter and Esc deal with the text themselves; the blur after them mustn't again.
  const handled = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(show(value, digits));
  }, [value, digits]);
  const commit = (raw = text) => {
    if (clearable && String(raw).trim() === "") {
      setBad(false);
      if (value !== null) onChange(null);
      return;
    }
    const v = evalNumber(raw);
    if (Number.isNaN(v)) {
      setBad(true);
      return;
    }
    const clamped = Math.min(max, Math.max(min, v));
    setBad(false);
    setText(show(clamped, digits));
    if (clamped !== value) onChange(clamped);
  };
  const nudge = (dir, e) => {
    const base = Number.isNaN(evalNumber(text)) ? (value ?? 0) : evalNumber(text);
    const by = e.shiftKey ? step * 10 : e.altKey ? step / 10 : step;
    const next = Math.min(max, Math.max(min, Math.round((base + dir * by) * 1e6) / 1e6));
    setText(show(next, digits));
    onChange(next);
  };
  return (
    <div className={clsx("min-w-0", compact ? "space-y-0.5" : "space-y-1")}>
      {label && <Label htmlFor={id} hint={hint}>{label}</Label>}
      <div className={clsx("flex items-center rounded-lg border bg-white transition focus-within:border-flame focus-within:ring-2 focus-within:ring-flame/20", bad ? "border-red-400" : "border-ink/15")}>
        <input
          id={id}
          className="w-full min-w-0 bg-transparent px-2.5 py-1.5 font-mono text-sm text-ink outline-none placeholder:text-ink/35"
          inputMode="decimal"
          value={text}
          placeholder={placeholder}
          aria-label={ariaLabel ?? label}
          autoFocus={autoFocus}
          onFocus={(e) => {
            focused.current = true;
            e.target.select();
          }}
          onBlur={() => {
            focused.current = false;
            if (handled.current) handled.current = false;
            else commit();
          }}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              commit();
              handled.current = true;
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setText(show(value, digits));
              setBad(false);
              handled.current = true;
              e.currentTarget.blur();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              nudge(1, e);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              nudge(-1, e);
            }
            e.stopPropagation();
          }}
        />
        {unit && <span className="pr-2.5 font-mono text-xs text-ink/40">{unit}</span>}
      </div>
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, maxLength = 60 }) {
  const id = useId();
  const [text, setText] = useState(value ?? "");
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value ?? "");
  }, [value]);
  return (
    <div className="space-y-1">
      {label && <Label htmlFor={id}>{label}</Label>}
      <input
        id={id}
        className="w-full rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-sm text-ink outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20"
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          if (text.trim() && text !== value) onChange(text.trim());
          else setText(value ?? "");
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setText(value ?? "");
            e.currentTarget.blur();
          }
          e.stopPropagation();
        }}
      />
    </div>
  );
}

// Words that change the part as they're typed (lettering): sent a moment
// after the typing stops and on leaving the box, never empty. `lines` over 1
// makes it a box that takes line breaks (Ctrl+Enter to finish).
export function LiveTextField({ label, value, onChange, maxLength = 60, lines = 1, placeholder }) {
  const id = useId();
  const [text, setText] = useState(value ?? "");
  const focused = useRef(false);
  const timer = useRef(null);
  useEffect(() => {
    if (!focused.current) setText(value ?? "");
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = (t) => {
    clearTimeout(timer.current);
    if (t.trim() && t !== value) onChange(t);
  };
  const Box = lines > 1 ? "textarea" : "input";
  return (
    <div className="space-y-1">
      {label && <Label htmlFor={id}>{label}</Label>}
      <Box
        id={id}
        rows={lines > 1 ? lines : undefined}
        className="block w-full resize-none rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-sm text-ink outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20"
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        spellCheck={false}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          send(text);
          if (!text.trim()) setText(value ?? "");
        }}
        onChange={(e) => {
          const t = e.target.value;
          setText(t);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => send(t), 350);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (lines === 1 || e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.currentTarget.blur();
          }
          if (e.key === "Escape") {
            clearTimeout(timer.current);
            setText(value ?? "");
            e.currentTarget.blur();
          }
          e.stopPropagation();
        }}
      />
    </div>
  );
}

export function SelectField({ label, value, options, onChange }) {
  const id = useId();
  return (
    <div className="space-y-1">
      {label && <Label htmlFor={id}>{label}</Label>}
      <select
        id={id}
        className="w-full rounded-lg border border-ink/15 bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}

// A row of buttons, one of them on.
export function Segmented({ value, options, onChange, label, small = false }) {
  return (
    <div className="space-y-1">
      {label && <Label>{label}</Label>}
      <div className="flex rounded-lg bg-ink/[0.06] p-0.5" role="radiogroup" aria-label={label}>
        {options.map(([v, text, disabled]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            disabled={disabled}
            onClick={() => onChange(v)}
            className={clsx(
              "flex-1 rounded-md px-1.5 font-medium transition disabled:cursor-not-allowed disabled:opacity-35",
              small ? "py-1 text-[11px]" : "py-1.5 text-xs",
              value === v ? "bg-white text-ink shadow-sm" : "text-ink/60 hover:text-ink",
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-0.5 text-sm text-ink/80">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={clsx("relative mt-0.5 h-4 w-7 flex-shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-flame/40", checked ? "bg-flame" : "bg-ink/20")}>
        <span className={clsx("absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all", checked ? "left-3.5" : "left-0.5")} />
      </span>
      <span>
        {label}
        {hint && <span className="block text-xs text-ink/45">{hint}</span>}
      </span>
    </label>
  );
}

// The filament swatches: `allowed(key)` false greys one out (the four-colour rule).
export function Swatches({ filaments, value, onChange, allowed = () => true, label = "Colour" }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {filaments.map((f) => {
        const ok = allowed(f.key);
        return (
          <button
            key={f.key}
            type="button"
            role="radio"
            aria-checked={value === f.key}
            aria-label={f.name}
            title={ok ? f.name : `${f.name}: four colours at most in one print`}
            onClick={() => onChange(f.key)}
            className={clsx(
              "relative h-7 w-7 rounded-full border transition",
              value === f.key ? "border-ink ring-2 ring-flame ring-offset-1" : "border-ink/20 hover:scale-110",
              !ok && "opacity-30",
            )}
            style={{ background: f.hex }}
          />
        );
      })}
    </div>
  );
}

export function Section({ title, children, aside }) {
  return (
    <section className="space-y-2.5 border-b border-ink/10 px-4 py-3.5 last:border-b-0">
      {(title || aside) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h3 className="font-display text-[13px] font-semibold uppercase tracking-wide text-ink/55">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Button({ children, onClick, kind = "plain", disabled, title, className, type = "button", small = false }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/50 disabled:cursor-not-allowed disabled:opacity-40",
        small ? "h-7 px-2.5 text-xs" : "h-9 px-3 text-sm",
        kind === "primary" && "bg-flame text-white hover:bg-flame-600",
        kind === "dark" && "bg-ink text-white hover:bg-ink-700",
        kind === "plain" && "border border-ink/15 bg-white text-ink hover:border-ink/30 hover:bg-ink/[0.03]",
        kind === "ghost" && "text-ink/70 hover:bg-ink/[0.06] hover:text-ink",
        kind === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50",
        className,
      )}
    >
      {children}
    </button>
  );
}
