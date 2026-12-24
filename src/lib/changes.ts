/**
 * Every assumption a scenario changes versus the base case, field by field,
 * and the individual financial impact of each change.
 *
 * Shared by the comparison page, the Scenario Builder attribution chart and
 * the simulated AI so they always describe the same set of changes.
 */
import type { Project, Scenario } from "./data/projects";
import type { ModelMetrics } from "./engine/types";
import { FIELDS, getValue, type FieldDef } from "./fields";
import { fieldDisplay } from "./format";
import { formatLever, LEVER_DEFS, ZERO_LEVERS, type DeepPartial, type LeverKey, type Levers } from "./levers";
import type { Assumptions } from "./engine/types";
import { baseResult, scenarioAssumptions, scenarioResult } from "./results";

type Sc = Pick<Scenario, "levers" | "overrides">;

/** Which assumption fields each lever moves (mirrors applyLevers). */
export const LEVER_FIELDS: Record<LeverKey, string[]> = {
  constructionCostPct: ["development.hotelCost", "development.officeCost", "development.resiCost", "development.basementRate", "development.podiumRate", "development.landscapingRate"],
  delayMonths: ["development.constructionDuration"],
  resiPricePct: ["residential.offPlanPrice"],
  offPlanSharePts: ["residential.offPlanShare"],
  hotelOccupancyPts: ["hotel.occupancyY1", "hotel.occupancyY2", "hotel.occupancyY3"],
  hotelAdrPct: ["hotel.adr"],
  officeRentPct: ["office.rent"],
  interestBps: ["financing.saibor"],
  exitCapBps: ["financing.exitCapRate"],
};

export interface FieldChange {
  id: string; // "group.key"
  field: FieldDef;
  base: number;
  value: number;
  /** How the change was made */
  via: "lever" | "edit" | "both";
  lever?: LeverKey;
}

/** Which components a project has. */
export function componentsOf(project: Project) {
  const a = project.baseAssumptions;
  return {
    hasHotel: a.hotel.keys > 0,
    hasOffice: a.office.nla > 0,
    hasResi: a.development.gfa > 0 && 1 - a.development.hotelShare - a.development.officeShare > 1e-6,
  };
}

/** Metrics that mean nothing for a project (e.g. sales value for an office-only scheme). */
export function irrelevantMetric(project: Project, key: string) {
  const { hasHotel, hasOffice, hasResi } = componentsOf(project);
  if (!hasResi && ["totalSalesRevenue", "netSalesCollections", "offPlanRevenue", "postDevRevenue", "units"].includes(key)) return true;
  if (!hasHotel && !hasOffice && ["totalNoi", "terminalValue", "exitNoi"].includes(key)) return true;
  return false;
}

/** Fields shown for a project: hides inputs for components the project does not have. */
export function relevantFields(project: Project): FieldDef[] {
  const a = project.baseAssumptions;
  const hasHotel = a.hotel.keys > 0;
  const hasOffice = a.office.nla > 0;
  const hasResi = a.development.gfa > 0 && 1 - a.development.hotelShare - a.development.officeShare > 1e-6;
  return FIELDS.filter((f) => {
    if (f.cornicheOnly && project.engine !== "corniche") return false;
    if (f.group === "hotel") return hasHotel;
    if (f.group === "office") return hasOffice;
    if (f.group === "residential") return hasResi;
    if (f.key === "hotelCost") return hasHotel;
    if (f.key === "officeCost") return hasOffice;
    if (f.key === "resiCost") return hasResi;
    return true;
  }).map((f) => localizeField(f, project));
}

/** Year-specific labels and workbook notes only make sense for Al Corniche; allowed ranges must contain each project's own base value. */
const GENERIC_LABELS: Record<string, string> = {
  "residential.offPlanPrice": "Off-plan price (launch year)",
  "residential.offPlanEscY2": "Off-plan escalation, year 2",
  "residential.offPlanEscY3": "Off-plan escalation, year 3",
  "hotel.adr": "Average daily rate (opening year)",
};
function localizeField(f: FieldDef, project: Project): FieldDef {
  const v = getValue(project.baseAssumptions, f);
  const min = Number.isFinite(v) && v < f.min ? (v >= 0 ? v * 0.5 : v * 2) : f.min;
  const max = Number.isFinite(v) && v > f.max ? v * 2 : f.max;
  if (project.engine === "corniche") return min === f.min && max === f.max ? f : { ...f, min, max };
  return {
    ...f,
    min,
    max,
    label: GENERIC_LABELS[`${f.group}.${f.key}`] ?? f.label.replace(/\s*\(?\b20\d\d(?:[–-]\d{2,4})?\)?/g, "").trim(),
    // Workbook notes quote Al Corniche quantities; keep only generic explanations.
    help: f.help && !/\d/.test(f.help) ? f.help : undefined,
    cell: undefined,
  };
}

export function fieldChanges(project: Project, sc: Sc): FieldChange[] {
  const eff = scenarioAssumptions(project, sc);
  const base = project.baseAssumptions;
  const ov = (sc.overrides ?? {}) as Record<string, Record<string, number> | undefined>;
  const out: FieldChange[] = [];
  for (const f of relevantFields(project)) {
    const b = getValue(base, f);
    const v = getValue(eff, f);
    if (Math.abs(v - b) <= Math.max(1e-9, Math.abs(b) * 1e-9)) continue;
    const id = `${f.group}.${f.key}`;
    const lever = LEVER_DEFS.find((d) => sc.levers[d.key] !== 0 && LEVER_FIELDS[d.key].includes(id))?.key;
    const edited = ov[f.group]?.[f.key] !== undefined;
    out.push({ id, field: f, base: b, value: v, via: lever && edited ? "both" : lever ? "lever" : "edit", lever });
  }
  return out;
}

/** One independently explainable change: a lever, or one hand-edited assumption. */
export interface Driver {
  id: string;
  kind: "lever" | "edit";
  label: string; // "Construction costs +10%" / "SAIBOR 5.50% → 7.50%"
  short: string;
  detail: string; // affected fields, original → revised
  lever?: LeverKey;
  field?: FieldDef;
  /** Impact when this change is layered on (edits first, then levers — same order as the model) */
  dIrr: number;
  dNpv: number;
  dTdc: number;
  dInterest: number;
  dPeakDebt: number;
  dProfit: number;
}

const arrow = (f: FieldDef, a: number, b: number) => `${fieldDisplay(a, f.format)} → ${fieldDisplay(b, f.format)}`;

export function drivers(project: Project, sc: Sc): { base: ModelMetrics; final: ModelMetrics; items: Driver[] } {
  const baseM = baseResult(project).metrics;
  const changes = fieldChanges(project, sc);
  const ov = (sc.overrides ?? {}) as Record<string, Record<string, number> | undefined>;
  const items: Driver[] = [];
  let curOv: DeepPartial<Assumptions> = {};
  let curLev: Levers = { ...ZERO_LEVERS };
  let prev = baseM;
  const step = () => {
    const m = scenarioResult(project, { levers: curLev, overrides: curOv }).metrics;
    const d = {
      dIrr: m.equityIrr - prev.equityIrr,
      dNpv: m.npv - prev.npv,
      dTdc: m.totalDevelopmentCost - prev.totalDevelopmentCost,
      dInterest: m.totalInterest - prev.totalInterest,
      dPeakDebt: m.peakDebt - prev.peakDebt,
      dProfit: m.netProfit - prev.netProfit,
    };
    prev = m;
    return d;
  };
  // 1. Hand-edited assumptions, one at a time (shown with their own original → edited values)
  for (const f of relevantFields(project)) {
    const v = ov[f.group]?.[f.key];
    if (v === undefined) continue;
    const b = getValue(project.baseAssumptions, f);
    if (Math.abs(v - b) <= 1e-12) continue;
    curOv = { ...curOv, [f.group]: { ...((curOv as Record<string, object>)[f.group] ?? {}), [f.key]: v } } as DeepPartial<Assumptions>;
    items.push({ id: `edit:${f.group}.${f.key}`, kind: "edit", label: `${f.label} ${arrow(f, b, v)}`, short: f.label, detail: "Detailed assumption edit", field: f, ...step() });
  }
  // 2. Levers on top
  for (const d of LEVER_DEFS) {
    if (!sc.levers[d.key]) continue;
    curLev = { ...curLev, [d.key]: sc.levers[d.key] };
    const fs = changes.filter((c) => c.lever === d.key);
    const detail = fs.length
      ? fs
          .slice(0, 3)
          .map((c) => `${c.field.label.replace(/ construction$/, "")} ${arrow(c.field, c.via === "both" ? (ov[c.field.group]?.[c.field.key] ?? c.base) : c.base, c.value)}`)
          .join("; ") + (fs.length > 3 ? `; +${fs.length - 3} more` : "")
      : "Scenario lever";
    items.push({ id: `lever:${d.key}`, kind: "lever", label: `${d.label} ${formatLever(d, sc.levers[d.key])}`, short: d.short, detail, lever: d.key, ...step() });
  }
  return { base: baseM, final: prev, items };
}

const M = (v: number) => `${v >= 0 ? "+" : "−"}SAR ${Math.abs(v / 1e6).toFixed(1)} M`;
const P = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(2)} pts`;

/** One plain-language line per driver, e.g. for AI answers and reports. */
export function driverLine(d: Driver) {
  const parts = [`equity IRR ${P(d.dIrr)}`, `NPV ${M(d.dNpv)}`];
  if (Math.abs(d.dTdc) >= 5e4) parts.push(`development cost ${M(d.dTdc)}`);
  if (Math.abs(d.dInterest) >= 5e4) parts.push(`interest ${M(d.dInterest)}`);
  const tail = d.kind === "lever" && d.detail !== "Scenario lever" ? ` (${d.detail})` : d.kind === "edit" ? " (detailed edit)" : "";
  return `**${d.label}**${tail}: ${parts.join(", ")}.`;
}
