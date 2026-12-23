"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Numeric input that keeps the user's text while typing and commits valid numbers. */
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
  const bump = (dir: 1 | -1) => {
    const v = clamp(+(value + dir * step).toFixed(6));
    onCommit(v);
  };
  return (
    <div
      className={cn(
        "group flex h-9 items-center rounded-lg border bg-background transition focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/25",
        changed && "border-gold/70 bg-gold-soft/30",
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
          if (isFinite(v) && clamp(v) !== value) onCommit(clamp(v));
          else if (!isFinite(v)) setText(String(value));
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
          if (isFinite(v)) onCommit(clamp(v));
        }}
        className="h-full w-full min-w-0 bg-transparent text-right text-[13px] font-medium tabular outline-none"
      />
      {suffix && <span className="shrink-0 pr-1 pl-1.5 text-[11px] text-muted-foreground">{suffix}</span>}
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => bump(1)} className="grid h-full w-7 shrink-0 place-items-center text-muted-foreground hover:text-navy-900 disabled:pointer-events-none" aria-label="Increase">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
