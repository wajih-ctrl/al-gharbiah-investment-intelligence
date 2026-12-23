"use client";

import { motion } from "motion/react";
import type { Risk, TornadoRow } from "@/lib/analysis";
import { pct, sar } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Horizontal tornado: each row shows equity IRR at the adverse and favourable shock around the current value. */
export function Tornado({ rows, base, compact }: { rows: TornadoRow[]; base: number; compact?: boolean }) {
  const all = rows.flatMap((r) => [r.low, r.high]).filter(isFinite);
  const span = Math.max(0.005, ...all.map((v) => Math.abs(v - base))) * 1.08;
  const x = (v: number) => 50 + ((v - base) / span) * 50;
  return (
    <div className="space-y-1">
      <div className="mb-2 flex items-center justify-between text-[10.5px] font-medium tracking-wide text-muted-foreground uppercase">
        <span>Lower IRR</span>
        <span className="rounded-full bg-navy-800 px-2 py-0.5 text-white">Equity IRR {pct(base, 2)}</span>
        <span>Higher IRR</span>
      </div>
      {rows.map((r, i) => {
        const lo = Math.min(r.low, r.high);
        const hi = Math.max(r.low, r.high);
        const adverseIsLow = r.low <= r.high;
        return (
          <div key={r.key} className={cn("grid items-center gap-3", compact ? "grid-cols-[110px_1fr]" : "grid-cols-[150px_1fr]")}>
            <div className="truncate text-right text-[12px] font-medium text-navy-900" title={r.label}>
              {r.label}
            </div>
            <div className="relative h-7">
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-navy-800/25" />
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: i * 0.04, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ left: `${x(lo)}%`, width: `${Math.max(0.4, 50 - x(lo))}%`, originX: 1 }}
                className="absolute top-1 bottom-1 rounded-l-md bg-negative/80"
              />
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: i * 0.04, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                style={{ left: "50%", width: `${Math.max(0.4, x(hi) - 50)}%`, originX: 0 }}
                className="absolute top-1 bottom-1 rounded-r-md bg-positive/80"
              />
              <span className="absolute top-1/2 -translate-y-1/2 pr-1.5 text-[10.5px] font-semibold text-negative tabular" style={{ right: `${100 - x(lo)}%` }}>
                {pct(lo, 1)} <span className="font-normal text-muted-foreground">{adverseIsLow ? r.lowLabel : r.highLabel}</span>
              </span>
              <span className="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[10.5px] font-semibold text-positive tabular" style={{ left: `${x(hi)}%` }}>
                {pct(hi, 1)} <span className="font-normal text-muted-foreground">{adverseIsLow ? r.highLabel : r.lowLabel}</span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** IRR bridge from base to scenario. */
export function Waterfall({
  base,
  final,
  steps,
  baseLabel = "Base",
  finalLabel = "Scenario",
}: {
  base: number;
  final: number;
  steps: { label: string; delta: number }[];
  baseLabel?: string;
  finalLabel?: string;
}) {
  const bars: { label: string; from: number; to: number; kind: "total" | "pos" | "neg" }[] = [{ label: baseLabel, from: 0, to: base, kind: "total" }];
  let run = base;
  for (const s of steps) {
    bars.push({ label: s.label, from: run, to: run + s.delta, kind: s.delta >= 0 ? "pos" : "neg" });
    run += s.delta;
  }
  bars.push({ label: finalLabel, from: 0, to: final, kind: "total" });
  const vals = bars.flatMap((b) => [b.from, b.to]);
  const minV = Math.min(...vals.filter((v, i) => bars[Math.floor(i / 2)].kind !== "total" || v !== 0));
  const lo = Math.max(0, Math.min(minV, base, final) - 0.02);
  const hi = Math.max(...vals) + 0.005;
  const y = (v: number) => ((Math.max(v, lo) - lo) / (hi - lo)) * 100;
  return (
    <div className="flex h-52 items-end gap-2 pt-6">
      {bars.map((b, i) => {
        const top = y(Math.max(b.from, b.to));
        const bot = b.kind === "total" ? 0 : y(Math.min(b.from, b.to));
        const d = b.to - b.from;
        return (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center">
            <div className="relative w-full flex-1">
              <motion.div
                initial={{ opacity: 0, scaleY: 0.2 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{ delay: i * 0.06, duration: 0.4 }}
                className={cn(
                  "absolute inset-x-[12%] rounded-md",
                  b.kind === "total" && "bg-navy-800",
                  b.kind === "pos" && "bg-positive",
                  b.kind === "neg" && "bg-negative",
                )}
                style={{ bottom: `${bot}%`, height: `${Math.max(1.2, top - bot)}%`, originY: 1 }}
              />
              <div className="absolute inset-x-0 text-center text-[10.5px] font-semibold tabular" style={{ bottom: `calc(${top}% + 4px)` }}>
                {b.kind === "total" ? pct(b.to, 2) : `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(2)}`}
              </div>
            </div>
            <div className="mt-1.5 line-clamp-2 h-7 w-full text-center text-[10.5px] leading-tight text-muted-foreground" title={b.label}>
              {b.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RankBars({
  items,
  format,
  reference,
  referenceLabel,
}: {
  items: { label: string; value: number; color: string; highlight?: boolean; sub?: string }[];
  format: "pct" | "sarM";
  reference?: number;
  referenceLabel?: string;
}) {
  const max = Math.max(...items.map((i) => i.value), reference ?? 0) * 1.05;
  const w = (v: number) => `${Math.max(1, (v / max) * 100)}%`;
  return (
    <div className="space-y-2.5">
      {items.map((it, i) => (
        <div key={it.label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-2 text-[12px]">
            <span className={cn("truncate", it.highlight ? "font-semibold text-navy-900" : "text-navy-900/80")}>{it.label}</span>
            <span className="shrink-0 font-semibold tabular">
              {format === "pct" ? pct(it.value, 2) : sar(it.value)}
              {it.sub && <span className="ml-2 font-normal text-muted-foreground">{it.sub}</span>}
            </span>
          </div>
          <div className="relative h-2.5 rounded-full bg-muted">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: w(it.value) }}
              transition={{ delay: i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ background: it.color, boxShadow: it.highlight ? `0 0 0 2px ${it.color}33` : undefined }}
            />
            {reference !== undefined && <div className="absolute -top-1 -bottom-1 w-[2px] rounded bg-navy-900/70" style={{ left: w(reference) }} />}
          </div>
        </div>
      ))}
      {reference !== undefined && (
        <div className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
          <span className="inline-block h-3 w-[2px] bg-navy-900/70" /> {referenceLabel}
        </div>
      )}
    </div>
  );
}

const SEV = { High: "bg-negative text-white", Medium: "bg-warning text-white", Low: "bg-mint-deep text-white" } as const;

export function RiskList({ risks, compact }: { risks: Risk[]; compact?: boolean }) {
  return (
    <div className="space-y-2">
      {risks.map((r) => (
        <div key={r.id} className="rounded-xl border bg-card p-3">
          <div className="flex items-start gap-3">
            <span className={cn("mt-0.5 grid h-6 min-w-9 place-items-center rounded-md px-1.5 text-[11px] font-bold tabular", SEV[r.severity])}>{r.score}</span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-navy-900">{r.title}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10.5px] text-muted-foreground">{r.category}</span>
                <span className="text-[10.5px] text-muted-foreground">
                  L{r.likelihood} × I{r.impact}
                </span>
              </div>
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">{r.evidence}</p>
              {!compact && (
                <p className="text-[12.5px] leading-relaxed">
                  <span className="font-semibold text-positive">Mitigation · </span>
                  {r.mitigation}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** 5×5 likelihood × impact heat-map. */
export function RiskMatrix({ risks }: { risks: Risk[] }) {
  const cells = [];
  for (let imp = 5; imp >= 1; imp--) {
    for (let lik = 1; lik <= 5; lik++) {
      const s = imp * lik;
      const here = risks.filter((r) => r.impact === imp && r.likelihood === lik);
      cells.push(
        <div
          key={`${imp}-${lik}`}
          className={cn(
            "relative grid aspect-square place-items-center rounded-md text-[10px] font-bold",
            s >= 15 ? "bg-negative/20" : s >= 8 ? "bg-warning/20" : "bg-mint",
          )}
        >
          {here.length > 0 && (
            <span className="grid size-6 place-items-center rounded-full bg-navy-900 text-white shadow" title={here.map((h) => h.title).join(", ")}>
              {here.length}
            </span>
          )}
        </div>,
      );
    }
  }
  return (
    <div className="flex gap-2">
      <div className="flex w-4 items-center">
        <span className="-rotate-90 text-[10px] font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase">Impact →</span>
      </div>
      <div className="flex-1">
        <div className="grid grid-cols-5 gap-1">{cells}</div>
        <div className="mt-1 text-center text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Likelihood →</div>
      </div>
    </div>
  );
}

/** Tiny inline sparkline (SVG). */
export function Sparkline({ values, className, stroke = "#dbb357", fill = true }: { values: number[]; className?: string; stroke?: string; fill?: boolean }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const W = 120;
  const H = 32;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - min) / (max - min || 1)) * (H - 4) - 2]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-8 w-full", className)} preserveAspectRatio="none" aria-hidden>
      {fill && <path d={`${d} L${W},${H} L0,${H} Z`} fill={stroke} opacity={0.12} />}
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Simple programme Gantt for the project timeline. */
export function Gantt({
  start,
  end,
  bars,
}: {
  start: number;
  end: number;
  bars: { label: string; from: number; to: number; color: string; note?: string }[];
}) {
  const years: number[] = [];
  for (let y = Math.floor(start); y <= Math.ceil(end) - 1; y++) years.push(y);
  const x = (v: number) => ((v - start) / (end - start)) * 100;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[140px_1fr] gap-3">
        <div />
        <div className="relative h-5">
          {years.map((y) => (
            <span key={y} className="absolute text-[10.5px] font-medium text-muted-foreground tabular" style={{ left: `${x(y)}%` }}>
              {y}
            </span>
          ))}
        </div>
      </div>
      {bars.map((b, i) => (
        <div key={b.label} className="grid grid-cols-[140px_1fr] items-center gap-3">
          <div className="truncate text-[12px] font-medium text-navy-900">{b.label}</div>
          <div className="relative h-6 rounded-md bg-muted/60">
            {years.map((y) => (
              <span key={y} className="absolute inset-y-0 w-px bg-background" style={{ left: `${x(y)}%` }} />
            ))}
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: i * 0.06, duration: 0.5 }}
              className="absolute inset-y-1 flex items-center overflow-hidden rounded px-2 text-[10.5px] font-semibold whitespace-nowrap text-white"
              style={{ left: `${x(b.from)}%`, width: `${Math.max(1.5, x(b.to) - x(b.from))}%`, background: b.color, originX: 0 }}
            >
              {b.note}
            </motion.div>
          </div>
        </div>
      ))}
    </div>
  );
}
