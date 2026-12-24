"use client";

import { Info, RotateCcw } from "lucide-react";
import { Slider as SliderPrimitive } from "radix-ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatLever, type LeverDef } from "@/lib/levers";
import { cn } from "@/lib/utils";

/** Centre-origin slider for a scenario lever: the fill grows from 0 and is coloured by whether the move helps or hurts returns. */
export function LeverSlider({
  def,
  value,
  saved,
  onChange,
  disabled,
  note,
  help,
}: {
  help?: string;
  def: LeverDef;
  value: number;
  saved?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  note?: string;
}) {
  const pos = (v: number) => ((v - def.min) / (def.max - def.min)) * 100;
  const zero = pos(0);
  const p = pos(value);
  const adverse = value !== 0 && (value > 0) === def.adverseUp;
  const changed = saved !== undefined && saved !== value;
  return (
    <div className={cn("space-y-2.5", disabled && "opacity-55")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[12.5px] leading-tight font-medium text-navy-900">{def.label}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="size-3.5 shrink-0 cursor-help text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-64 text-xs">{help ?? def.help}</TooltipContent>
          </Tooltip>
          {changed && <span className="size-1.5 shrink-0 rounded-full bg-gold" title="Unsaved change" />}
        </div>
        <div className="flex items-center gap-1">
          {value !== 0 && !disabled && (
            <button onClick={() => onChange(0)} className="rounded p-0.5 text-muted-foreground hover:text-navy-900" aria-label={`Reset ${def.label}`}>
              <RotateCcw className="size-3" />
            </button>
          )}
          <span
            className={cn(
              "min-w-[64px] rounded-md px-2 py-0.5 text-center text-[12px] font-semibold tabular",
              value === 0 ? "bg-muted text-muted-foreground" : adverse ? "bg-negative/10 text-negative" : "bg-positive/10 text-positive",
            )}
          >
            {value === 0 ? "Base" : formatLever(def, value)}
          </span>
        </div>
      </div>
      <SliderPrimitive.Root
        value={[value]}
        min={def.min}
        max={def.max}
        step={def.step}
        disabled={disabled}
        onValueChange={(v) => onChange(v[0])}
        className="relative flex h-5 w-full touch-none items-center select-none"
        aria-label={def.label}
      >
        <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-muted">
          <div
            className={cn("absolute inset-y-0 transition-colors", adverse ? "bg-negative/70" : "bg-positive/70")}
            style={{ left: `${Math.min(zero, p)}%`, width: `${Math.abs(p - zero)}%` }}
          />
        </SliderPrimitive.Track>
        <span className="pointer-events-none absolute top-1/2 h-3 w-[2px] -translate-y-1/2 rounded bg-navy-900/35" style={{ left: `calc(${zero}% - 1px)` }} />
        {saved !== undefined && saved !== value && (
          <span className="pointer-events-none absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold bg-background" style={{ left: `${pos(saved)}%` }} />
        )}
        <SliderPrimitive.Thumb className="block size-4 rounded-full border-2 border-navy-800 bg-white shadow-md ring-gold/40 transition-shadow outline-none hover:ring-4 focus-visible:ring-4 disabled:pointer-events-none" />
      </SliderPrimitive.Root>
      <div className="flex justify-between text-[10px] text-muted-foreground tabular">
        <span>{formatLever(def, def.min)}</span>
        {note && <span className="text-gold-deep">{note}</span>}
        <span>{formatLever(def, def.max)}</span>
      </div>
    </div>
  );
}
