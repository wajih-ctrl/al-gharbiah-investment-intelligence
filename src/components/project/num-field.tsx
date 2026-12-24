"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/**
 * Numeric input that keeps the user's text while typing and commits valid numbers.
 * Values outside the realistic range are flagged while typing and capped on leaving the field.
 */
export function NumField({
  value,
  onCommit,
  step = 1,
  suffix,
  disabled,
  className,
  min,
  max,
  changed,
}: {
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  className?: string;
  min?: number;
  max?: number;
  changed?: boolean;
}) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const parsed = parseFloat(text.replace(/,/g, ""));
  const outOfRange = focused && isFinite(parsed) && (parsed < (min ?? -Infinity) || parsed > (max ?? Infinity));
  const notNumber = focused && text.trim() !== "" && text.trim() !== "-" && !isFinite(parsed);
  const fmt = (v: number) => v.toLocaleString("en", { maximumFractionDigits: 4 });
  const bump = (dir: 1 | -1) => {
    const v = clamp(+(value + dir * step).toFixed(6));
    onCommit(v);
  };
  return (
    <div className="relative">
    <div
      className={cn(
        "group flex h-9 items-center rounded-lg border bg-background transition focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/25",
        changed && "border-gold/70 bg-gold-soft/30",
        (outOfRange || notNumber) && "border-negative focus-within:border-negative focus-within:ring-negative/20",
        disabled && "opacity-60",
        className,
      )}
    >
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => bump(-1)} className="grid h-full w-7 shrink-0 place-items-center text-muted-foreground hover:text-navy-900 disabled:pointer-events-none" aria-label="Decrease">
        <Minus className="size-3.5" />
      </button>
      <input
        inputMode="decimal"
        disabled={disabled}
        value={focused ? text : String(value)}
        onFocus={() => {
          setText(String(value));
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
          const v = parseFloat(text.replace(/,/g, ""));
          if (isFinite(v) && clamp(v) !== v) toast.warning("Value outside the realistic range", { description: `${fmt(v)}${suffix ? ` ${suffix}` : ""} was set to ${fmt(clamp(v))}${suffix ? ` ${suffix}` : ""} (allowed ${fmt(min ?? -Infinity)} – ${fmt(max ?? Infinity)}).` });
          if (isFinite(v) && clamp(v) !== value) onCommit(clamp(v));
          else if (!isFinite(v)) {
            if (text.trim() !== "") toast.warning("Please enter a number", { description: "The previous value was kept." });
            setText(String(value));
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "ArrowUp") {
            e.preventDefault();
            bump(1);
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            bump(-1);
          }
        }}
        onChange={(e) => {
          setText(e.target.value);
          const v = parseFloat(e.target.value.replace(/,/g, ""));
          // commit live only when the value is within range; out-of-range values are capped on blur
          if (isFinite(v) && clamp(v) === v) onCommit(v);
        }}
        className="h-full w-full min-w-0 bg-transparent text-right text-[13px] font-medium tabular outline-none"
      />
      {suffix && <span className="shrink-0 pr-1 pl-1.5 text-[11px] text-muted-foreground">{suffix}</span>}
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => bump(1)} className="grid h-full w-7 shrink-0 place-items-center text-muted-foreground hover:text-navy-900 disabled:pointer-events-none" aria-label="Increase">
        <Plus className="size-3.5" />
      </button>
    </div>
    {(outOfRange || notNumber) && (
      <div role="alert" className="absolute top-full right-0 z-10 mt-1 rounded-md bg-negative px-2 py-1 text-[10.5px] font-medium whitespace-nowrap text-white shadow">
        {notNumber ? "Enter a number" : `Allowed ${fmt(min ?? -Infinity)} – ${fmt(max ?? Infinity)}${suffix ? ` ${suffix}` : ""} · will be capped`}
      </div>
    )}
    </div>
  );
}
