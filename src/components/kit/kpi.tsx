"use client";

import NumberFlow from "@number-flow/react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { emptyMetric, fmtDelta, METRICS, tone, type MetricFormat, type MetricKey } from "@/lib/metrics";
import type { ModelMetrics } from "@/lib/engine/types";
import { cn } from "@/lib/utils";
import { usePageEngine } from "./use-engine";
import { GLOSSARY } from "./term";

const glossFor = (label: string) =>
  Object.entries(GLOSSARY)
    .filter(([k]) => new RegExp(`\\b${k}\\b`).test(label))
    .map(([k, v]) => ({ k, ...v }));

/** Animated metric value. */
export function MetricValue({ value, format, className, digits }: { value: number; format: MetricFormat; className?: string; digits?: number }) {
  if (!isFinite(value)) return <span className={cn("tabular", className)} title={format === "pct" ? "Not meaningful: investors do not recover their equity in this case" : format === "month" ? "Investors do not recover their equity within the hold period" : undefined}>{emptyMetric(format)}</span>;
  const common = { className: cn("tabular", className), willChange: true } as const;
  switch (format) {
    case "pct":
      return <NumberFlow {...common} value={value * 100} suffix="%" format={{ minimumFractionDigits: digits ?? 2, maximumFractionDigits: digits ?? 2 }} />;
    case "sarM":
      return <NumberFlow {...common} value={value / 1e6} suffix=" M" format={{ minimumFractionDigits: digits ?? 1, maximumFractionDigits: digits ?? 1 }} />;
    case "x":
      return <NumberFlow {...common} value={value} suffix="x" format={{ minimumFractionDigits: digits ?? 2, maximumFractionDigits: digits ?? 2 }} />;
    case "ratio":
      return <NumberFlow {...common} value={value} format={{ minimumFractionDigits: digits ?? 2, maximumFractionDigits: digits ?? 2 }} />;
    case "month":
      return <NumberFlow {...common} value={Math.round(value)} prefix="M" />;
    case "years":
      return <NumberFlow {...common} value={value} suffix=" yrs" format={{ maximumFractionDigits: 1, minimumFractionDigits: 1 }} />;
    default:
      return <NumberFlow {...common} value={value} format={{ maximumFractionDigits: digits ?? 0 }} />;
  }
}

export function Delta({
  value,
  format,
  up,
  className,
  size = "sm",
  label,
  dark,
}: {
  value: number;
  format: MetricFormat;
  up: boolean;
  className?: string;
  size?: "xs" | "sm";
  label?: string;
  dark?: boolean;
}) {
  const t = tone(value, up, format === "pct" ? 5e-6 : format === "sarM" ? 5e3 : 1e-6);
  const Icon = t === "flat" ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap rounded-full font-semibold tabular",
        size === "xs" ? "h-[18px] px-1.5 text-[10.5px]" : "h-5 px-2 text-[11px]",
        !dark && t === "pos" && "bg-positive/10 text-positive",
        !dark && t === "neg" && "bg-negative/10 text-negative",
        !dark && t === "flat" && "bg-muted text-muted-foreground",
        dark && "bg-white/10",
        dark && t === "pos" && "text-[#8fe0b8]",
        dark && t === "neg" && "text-[#ffab96]",
        dark && t === "flat" && "text-white/60",
        className,
      )}
    >
      <Icon className={size === "xs" ? "size-3" : "size-3.5"} />
      {t === "flat" ? "no change" : fmtDelta(value, format)}
      {label && <span className="ml-0.5 font-medium opacity-70">{label}</span>}
    </span>
  );
}

export function KpiCard({
  metric,
  value,
  base,
  icon,
  className,
  dark,
  caption,
  hero,
  footer,
}: {
  metric: MetricKey;
  value: number;
  base?: number;
  icon?: ReactNode;
  className?: string;
  dark?: boolean;
  caption?: string;
  hero?: boolean;
  footer?: ReactNode;
}) {
  const engine = usePageEngine();
  const def = METRICS[metric];
  const d = base !== undefined ? value - base : undefined;
  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border p-4 transition-colors",
        dark ? "border-white/10 bg-white/[0.04] text-white" : "bg-card hover:border-gold/50",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className={cn("cursor-help truncate text-[11.5px] font-medium tracking-wide uppercase", dark ? "text-white/60" : "text-muted-foreground")}>
              {def?.short ?? def?.label ?? metric}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-64 text-xs">
            <div className="font-semibold">{def?.label}</div>
            <div className="opacity-85">{def?.help}</div>
            {glossFor(def?.label ?? "").map((g) => (
              <div key={g.k} className="mt-1.5 border-t border-current/15 pt-1.5 opacity-85">
                <span className="font-semibold">{g.k}</span> — {g.name}: {g.def}
              </div>
            ))}
            {def?.cell && engine !== "simplified" && <div className="mt-1 font-mono text-[10px] opacity-70">Workbook cell {def.cell}</div>}
          </TooltipContent>
        </Tooltip>
        {icon && <span className={cn("shrink-0", dark ? "text-gold" : "text-gold-deep")}>{icon}</span>}
      </div>
      <div className={cn("font-semibold tracking-tight", hero ? "text-[34px] leading-none" : "text-[25px] leading-none", dark && "text-gold")}>
        <MetricValue value={value} format={def?.format ?? "num"} />
      </div>
      <div className="flex min-h-5 flex-wrap items-center gap-1.5">
        {d !== undefined && <Delta value={d} format={def?.format ?? "num"} up={def?.up ?? true} label="vs base" size="xs" />}
        {caption && <span className={cn("text-[11px]", dark ? "text-white/50" : "text-muted-foreground")}>{caption}</span>}
      </div>
      {footer}
    </div>
  );
}

export function KpiStrip({
  metrics,
  keys,
  base,
  dark,
  className,
}: {
  metrics: ModelMetrics;
  keys: MetricKey[];
  base?: ModelMetrics;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6", className)}>
      {keys.map((k) => (
        <KpiCard key={k} metric={k} value={metrics[k]} base={base?.[k]} dark={dark} />
      ))}
    </div>
  );
}

export function StatInline({ label, value, hint, className }: { label: string; value: ReactNode; hint?: string; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="truncate text-[15px] font-semibold tabular">{value}</div>
      {hint && <div className="truncate text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}
