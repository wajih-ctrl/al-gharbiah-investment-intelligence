import type { Assumptions } from "./engine/types";

/** High-level scenario levers, expressed relative to the project's base assumptions. */
export interface Levers {
  /** % change to all hard construction cost rates (buildings, parking, landscaping) */
  constructionCostPct: number;
  /** % change to residential selling prices (off-plan base price; post-dev follows) */
  resiPricePct: number;
  /** Percentage-point change to hotel occupancy (every operating year) */
  hotelOccupancyPts: number;
  /** % change to hotel ADR */
  hotelAdrPct: number;
  /** % change to office rent */
  officeRentPct: number;
  /** Basis-point change to the borrowing rate (SAIBOR + margin) */
  interestBps: number;
  /** Basis-point change to the exit cap rate */
  exitCapBps: number;
  /** Months of construction delay */
  delayMonths: number;
  /** Percentage-point change to the share of units sold off-plan */
  offPlanSharePts: number;
}

export const ZERO_LEVERS: Levers = {
  constructionCostPct: 0,
  resiPricePct: 0,
  hotelOccupancyPts: 0,
  hotelAdrPct: 0,
  officeRentPct: 0,
  interestBps: 0,
  exitCapBps: 0,
  delayMonths: 0,
  offPlanSharePts: 0,
};

export type LeverKey = keyof Levers;

export interface LeverDef {
  key: LeverKey;
  label: string;
  short: string;
  unit: "%" | "pts" | "bps" | "mo";
  min: number;
  max: number;
  step: number;
  group: "Development" | "Residential" | "Hotel" | "Office" | "Financing";
  /** true when an increase is unfavourable for returns */
  adverseUp: boolean;
  help: string;
}

export const LEVER_DEFS: LeverDef[] = [
  { key: "constructionCostPct", label: "Construction costs", short: "Construction", unit: "%", min: -20, max: 30, step: 1, group: "Development", adverseUp: true, help: "Scales every hard-cost rate: hotel, office, residential, parking and landscaping. Soft costs and DMF follow automatically as % of hard cost." },
  { key: "delayMonths", label: "Construction delay", short: "Delay", unit: "mo", min: 0, max: 18, step: 1, group: "Development", adverseUp: true, help: "Extends the construction programme. Operations, post-development sales and exit shift later." },
  { key: "resiPricePct", label: "Residential selling prices", short: "Resi prices", unit: "%", min: -25, max: 25, step: 1, group: "Residential", adverseUp: false, help: "Changes the off-plan base price (SAR/sqm). Escalations and the post-development premium apply on top." },
  { key: "offPlanSharePts", label: "Off-plan sales share", short: "Off-plan share", unit: "pts", min: -20, max: 30, step: 5, group: "Residential", adverseUp: false, help: "Shifts units between off-plan (cheaper, earlier cash) and post-completion sales (higher price, later cash)." },
  { key: "hotelOccupancyPts", label: "Hotel occupancy", short: "Occupancy", unit: "pts", min: -20, max: 15, step: 1, group: "Hotel", adverseUp: false, help: "Applied to occupancy in every operating year (base 50% → 55% → 65%)." },
  { key: "hotelAdrPct", label: "Hotel ADR", short: "ADR", unit: "%", min: -25, max: 25, step: 1, group: "Hotel", adverseUp: false, help: "Average daily rate (base SAR 1,300 escalating 2% p.a.)." },
  { key: "officeRentPct", label: "Office rent", short: "Office rent", unit: "%", min: -25, max: 25, step: 1, group: "Office", adverseUp: false, help: "Office rental rate (base SAR 2,200/sqm/yr, 2% annual escalation)." },
  { key: "interestBps", label: "Borrowing rate", short: "Interest", unit: "bps", min: -200, max: 400, step: 25, group: "Financing", adverseUp: true, help: "Change to SAIBOR + margin (base 5.50% + 3.00% = 8.50%)." },
  { key: "exitCapBps", label: "Exit cap rate", short: "Exit cap", unit: "bps", min: -150, max: 250, step: 25, group: "Financing", adverseUp: true, help: "Cap rate applied to forward NOI at exit (base 7.50%). Higher cap rate = lower terminal value." },
];

/** Lever explanation using the project's own base values (the static help quotes Al Corniche). */
export function leverHelp(def: LeverDef, a: Assumptions): string {
  const p = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;
  switch (def.key) {
    case "constructionCostPct":
      return "Scales every hard-cost rate (buildings, parking and landscaping). Contingency, design, soft costs and DMF follow automatically as % of hard cost.";
    case "hotelOccupancyPts":
      return `Applied to occupancy in every operating year (base ${p(a.hotel.occupancyY1)} → ${p(a.hotel.occupancyY2)} → ${p(a.hotel.occupancyY3)}).`;
    case "hotelAdrPct":
      return `Average daily rate (base SAR ${Math.round(a.hotel.adr).toLocaleString()}, escalating ${p(a.hotel.adrEscalation, 1)} p.a.).`;
    case "officeRentPct":
      return `Office rental rate (base SAR ${Math.round(a.office.rent).toLocaleString()}/sqm/yr, ${p(a.office.escalation, 1)} annual escalation).`;
    case "interestBps":
      return `Change to SAIBOR + margin (base ${p(a.financing.saibor, 2)} + ${p(a.financing.margin, 2)} = ${p(a.financing.saibor + a.financing.margin, 2)}).`;
    case "exitCapBps":
      return `Cap rate applied to forward NOI at exit (base ${p(a.financing.exitCapRate, 2)}). Higher cap rate = lower exit value.`;
    default:
      return def.help;
  }
}

export const LEVER_BY_KEY = Object.fromEntries(LEVER_DEFS.map((d) => [d.key, d])) as Record<LeverKey, LeverDef>;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function applyLevers(base: Assumptions, l: Levers): Assumptions {
  const a = structuredClone(base);
  const c = 1 + l.constructionCostPct / 100;
  const d = a.development;
  d.hotelCost *= c;
  d.officeCost *= c;
  d.resiCost *= c;
  d.landscapingRate *= c;
  d.podiumRate *= c;
  d.surfaceRate *= c;
  d.basementRate *= c;
  d.constructionDuration += l.delayMonths;

  a.residential.offPlanPrice *= 1 + l.resiPricePct / 100;
  a.residential.offPlanShare = clamp01(a.residential.offPlanShare + l.offPlanSharePts / 100);

  const h = a.hotel;
  h.occupancyY1 = clamp01(h.occupancyY1 + l.hotelOccupancyPts / 100);
  h.occupancyY2 = clamp01(h.occupancyY2 + l.hotelOccupancyPts / 100);
  h.occupancyY3 = clamp01(h.occupancyY3 + l.hotelOccupancyPts / 100);
  h.adr *= 1 + l.hotelAdrPct / 100;

  a.office.rent *= 1 + l.officeRentPct / 100;
  a.financing.saibor += l.interestBps / 10_000;
  a.financing.exitCapRate = Math.max(0.03, a.financing.exitCapRate + l.exitCapBps / 10_000);
  return a;
}

/**
 * Converts edited values shown with the levers applied back into the values to store
 * as detailed edits. Levers are applied on top of detailed edits (see scenarioAssumptions),
 * so storing the inverse makes the edited field come out exactly as typed.
 */
export function removeLevers(o: DeepPartial<Assumptions>, l: Levers): DeepPartial<Assumptions> {
  const out = structuredClone(o) as Record<string, Record<string, number>>;
  const c = 1 + l.constructionCostPct / 100;
  const inv: Record<string, Record<string, (v: number) => number>> = {
    development: {
      hotelCost: (v) => v / c,
      officeCost: (v) => v / c,
      resiCost: (v) => v / c,
      landscapingRate: (v) => v / c,
      podiumRate: (v) => v / c,
      surfaceRate: (v) => v / c,
      basementRate: (v) => v / c,
      constructionDuration: (v) => v - l.delayMonths,
    },
    residential: {
      offPlanPrice: (v) => v / (1 + l.resiPricePct / 100),
      offPlanShare: (v) => clamp01(v - l.offPlanSharePts / 100),
    },
    hotel: {
      occupancyY1: (v) => clamp01(v - l.hotelOccupancyPts / 100),
      occupancyY2: (v) => clamp01(v - l.hotelOccupancyPts / 100),
      occupancyY3: (v) => clamp01(v - l.hotelOccupancyPts / 100),
      adr: (v) => v / (1 + l.hotelAdrPct / 100),
    },
    office: { rent: (v) => v / (1 + l.officeRentPct / 100) },
    financing: {
      saibor: (v) => v - l.interestBps / 10_000,
      exitCapRate: (v) => v - l.exitCapBps / 10_000,
    },
  };
  for (const g of Object.keys(out)) {
    for (const k of Object.keys(out[g] ?? {})) {
      const f = inv[g]?.[k];
      if (f) out[g][k] = f(out[g][k]);
    }
  }
  return out as DeepPartial<Assumptions>;
}

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export function applyOverrides(a: Assumptions, o: DeepPartial<Assumptions> | undefined): Assumptions {
  if (!o) return a;
  const out = structuredClone(a);
  for (const g of Object.keys(o) as (keyof Assumptions)[]) {
    const group = o[g];
    if (!group) continue;
    Object.assign(out[g], group);
  }
  return out;
}

export function countOverrides(o: DeepPartial<Assumptions> | undefined) {
  if (!o) return 0;
  return Object.values(o).reduce((s, g) => s + Object.keys(g ?? {}).length, 0);
}

export function activeLevers(l: Levers) {
  return LEVER_DEFS.filter((d) => l[d.key] !== 0);
}

export function formatLever(def: LeverDef, v: number) {
  const sign = v > 0 ? "+" : "";
  switch (def.unit) {
    case "%":
      return `${sign}${v}%`;
    case "pts":
      return `${sign}${v} pts`;
    case "bps":
      return `${sign}${v} bps`;
    case "mo":
      return `${sign}${v} mo`;
  }
}
