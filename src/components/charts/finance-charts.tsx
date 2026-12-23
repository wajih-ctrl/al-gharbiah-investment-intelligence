"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import type { ModelResult } from "@/lib/engine/types";
import { pct, sar } from "@/lib/format";
import { annualCashflow, costPhasing, monthlySeries, revenueByYear } from "@/lib/series";
import { cn } from "@/lib/utils";

export const C = {
  navy: "#1f284b",
  navy2: "#3d4a80",
  gold: "#dbb357",
  goldDeep: "#b8892a",
  mint: "#6f9e98",
  mintSoft: "#a9cbc6",
  terra: "#b4452c",
  slate: "#6d758f",
  positive: "#2f7d5b",
};

const mAxis = (v: number) => `${Math.round(v / 1e6)}`;

type TipPayload = { name?: string; value?: number; color?: string; dataKey?: string | number; payload?: Record<string, unknown> };

export function SarTooltip({
  active,
  payload,
  label,
  config,
  pctKeys = [],
}: {
  active?: boolean;
  payload?: TipPayload[];
  label?: string | number;
  config: ChartConfig;
  pctKeys?: string[];
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-44 rounded-lg border bg-popover/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 font-semibold text-navy-900">{label}</div>
      <div className="space-y-1">
        {payload.map((p) => {
          const key = String(p.dataKey ?? p.name);
          const cfg = config[key];
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-[3px]" style={{ background: p.color }} />
                {cfg?.label ?? p.name}
              </span>
              <span className="font-semibold tabular">{pctKeys.includes(key) ? pct(p.value ?? 0, 2) : sar(p.value ?? 0, { unit: "M" })}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const axisProps = { tickLine: false, axisLine: false, fontSize: 11 } as const;

export function AnnualCashflowChart({ r, className }: { r: ModelResult; className?: string }) {
  const data = annualCashflow(r).map((a) => ({ ...a, costs: a.outflows, cumNet: 0 }));
  let run = 0;
  for (const d of data) {
    run += d.preFinancing;
    d.cumNet = run;
  }
  const config = {
    sales: { label: "Sales collections", color: C.gold },
    noi: { label: "Operating NOI", color: C.mint },
    exit: { label: "Exit proceeds", color: C.goldDeep },
    land: { label: "Land", color: C.slate },
    construction: { label: "Construction", color: C.navy },
    soft: { label: "Soft costs & DMF", color: C.navy2 },
    cumNet: { label: "Cumulative net before financing", color: C.terra },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[300px] w-full", className)}>
      <ComposedChart data={data} stackOffset="sign" margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="year" {...axisProps} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} label={{ value: "SAR M", angle: -90, position: "insideLeft", fontSize: 10, fill: "#6d758f" }} />
        <ReferenceLine y={0} stroke="#1f284b" strokeOpacity={0.3} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        <Bar dataKey="sales" stackId="a" fill="var(--color-sales)" radius={[0, 0, 0, 0]} />
        <Bar dataKey="noi" stackId="a" fill="var(--color-noi)" />
        <Bar dataKey="exit" stackId="a" fill="var(--color-exit)" radius={[4, 4, 0, 0]} />
        <Bar dataKey="land" stackId="a" fill="var(--color-land)" />
        <Bar dataKey="construction" stackId="a" fill="var(--color-construction)" />
        <Bar dataKey="soft" stackId="a" fill="var(--color-soft)" radius={[0, 0, 4, 4]} />
        <Line dataKey="cumNet" type="monotone" stroke="var(--color-cumNet)" strokeWidth={2.2} dot={{ r: 3 }} />
      </ComposedChart>
    </ChartContainer>
  );
}

export function DebtCurveChart({ r, className }: { r: ModelResult; className?: string }) {
  const data = monthlySeries(r);
  const config = {
    debt: { label: "Debt balance", color: C.navy },
    cum: { label: "Cumulative investor cash flow", color: C.gold },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[300px] w-full", className)}>
      <ComposedChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="debt-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.navy} stopOpacity={0.35} />
            <stop offset="100%" stopColor={C.navy} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" {...axisProps} interval={11} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} />
        <ReferenceLine y={0} stroke="#1f284b" strokeOpacity={0.3} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        <Area dataKey="debt" type="monotone" stroke="var(--color-debt)" fill="url(#debt-g)" strokeWidth={2} />
        <Line dataKey="cum" type="monotone" stroke="var(--color-cum)" strokeWidth={2.4} dot={false} />
      </ComposedChart>
    </ChartContainer>
  );
}

export function OverlayChart({
  series,
  metric,
  className,
  height = 280,
}: {
  series: { id: string; label: string; color: string; r: ModelResult }[];
  metric: "cum" | "debt";
  className?: string;
  height?: number;
}) {
  const maxLen = Math.max(...series.map((s) => s.r.months + 1));
  const data: Record<string, number | string>[] = [];
  const first = series.reduce((a, b) => (a.r.months >= b.r.months ? a : b));
  const labels = monthlySeries(first.r).map((p) => p.label);
  for (let i = 0; i < maxLen; i++) {
    const row: Record<string, number | string> = { label: labels[i] ?? `M${i}` };
    for (const s of series) {
      const arr = metric === "cum" ? s.r.monthly.cumulativeInvestor : s.r.monthly.debtBalance;
      if (i < arr.length) row[s.id] = arr[i];
    }
    data.push(row);
  }
  const config = Object.fromEntries(series.map((s) => [s.id, { label: s.label, color: s.color }])) as ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto w-full", className)} style={{ height }}>
      <LineChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" {...axisProps} interval={11} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} />
        <ReferenceLine y={0} stroke="#1f284b" strokeOpacity={0.3} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        {series.map((s, i) => (
          <Line key={s.id} dataKey={s.id} type="monotone" stroke={s.color} strokeWidth={i === 0 ? 2.6 : 2} strokeDasharray={i === 0 ? undefined : undefined} dot={false} />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

/** Annual net investor cash flow per scenario (grouped bars). */
export function AnnualOverlayChart({ series, className, height = 280 }: { series: { id: string; label: string; color: string; r: ModelResult }[]; className?: string; height?: number }) {
  const years = annualCashflow(series[0].r).map((a) => a.year);
  const data = years.map((y) => {
    const row: Record<string, number | string> = { label: String(y) };
    for (const s of series) row[s.id] = annualCashflow(s.r).find((a) => a.year === y)?.investor ?? 0;
    return row;
  });
  const config = Object.fromEntries(series.map((s) => [s.id, { label: s.label, color: s.color }])) as ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto w-full", className)} style={{ height }}>
      <BarChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} />
        <ReferenceLine y={0} stroke="#1f284b" strokeOpacity={0.3} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        {series.map((s) => (
          <Bar key={s.id} dataKey={s.id} fill={s.color} radius={[3, 3, 0, 0]} />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

export function CostPhasingChart({ r, className }: { r: ModelResult; className?: string }) {
  const data = costPhasing(r);
  const config = {
    land: { label: "Land", color: C.slate },
    construction: { label: "Construction", color: C.navy },
    soft: { label: "Soft costs & DMF", color: C.gold },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[260px] w-full", className)}>
      <BarChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="year" {...axisProps} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        <Bar dataKey="land" stackId="a" fill="var(--color-land)" />
        <Bar dataKey="construction" stackId="a" fill="var(--color-construction)" />
        <Bar dataKey="soft" stackId="a" fill="var(--color-soft)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

export function RevenueTimelineChart({ r, className }: { r: ModelResult; className?: string }) {
  const data = revenueByYear(r);
  const config = {
    offPlan: { label: "Off-plan collections", color: C.gold },
    postDev: { label: "Completed-unit sales", color: C.goldDeep },
    hotel: { label: "Hotel NOI", color: C.mint },
    office: { label: "Office NOI", color: C.mintSoft },
    exit: { label: "Exit proceeds", color: C.navy },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[260px] w-full", className)}>
      <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="year" {...axisProps} />
        <YAxis tickFormatter={mAxis} {...axisProps} width={44} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        {(["offPlan", "postDev", "hotel", "office", "exit"] as const).map((k) => (
          <Area key={k} dataKey={k} stackId="a" type="monotone" stroke={config[k].color} fill={config[k].color} fillOpacity={0.75} />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

export function Donut({
  data,
  className,
  center,
  size = 180,
}: {
  data: { name: string; value: number; color: string }[];
  className?: string;
  center?: React.ReactNode;
  size?: number;
}) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className={cn("flex flex-col items-center gap-4 sm:flex-row", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <PieChart width={size} height={size}>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={size * 0.32} outerRadius={size * 0.48} paddingAngle={1.5} stroke="none" startAngle={90} endAngle={-270}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
        {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
      </div>
      <div className="w-full min-w-0 space-y-1.5">
        {data.map((d) => (
          <div key={d.name} className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: d.color }} />
              <span className="truncate">{d.name}</span>
            </span>
            <span className="shrink-0 tabular">
              <span className="font-semibold">{sar(d.value, { unit: "M" })}</span>
              <span className="ml-2 inline-block w-10 text-right text-muted-foreground">{pct(d.value / (total || 1), 0)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MiniBars({ data, className, color = C.gold }: { data: { label: string; value: number }[]; className?: string; color?: string }) {
  const config = { value: { label: "Value", color } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={cn("aspect-auto h-[160px] w-full", className)}>
      <BarChart data={data} margin={{ left: 0, right: 0, top: 4 }}>
        <XAxis dataKey="label" {...axisProps} />
        <ChartTooltip content={<SarTooltip config={config} />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
