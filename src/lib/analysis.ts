import type { Project, Scenario } from "./data/projects";
import type { ModelResult } from "./engine/types";
import { LEVER_BY_KEY, type LeverKey, type Levers } from "./levers";
import { scenarioAssumptions, scenarioResult } from "./results";
import { componentsOf, drivers } from "./changes";
import { unitWords } from "./data/projects";
import { pct, sar } from "./format";

type Sc = Pick<Scenario, "levers" | "overrides">;

const withLever = (sc: Sc, key: LeverKey, delta: number): Sc => ({
  ...sc,
  levers: { ...sc.levers, [key]: sc.levers[key] + delta } as Levers,
});

export interface TornadoRow {
  key: LeverKey;
  label: string;
  lowLabel: string;
  highLabel: string;
  low: number; // equity IRR at low shock
  high: number; // equity IRR at high shock
  lowNpv: number;
  highNpv: number;
  range: number;
}

const SHOCKS: { key: LeverKey; low: number; high: number; lowLabel: string; highLabel: string }[] = [
  { key: "resiPricePct", low: -10, high: 10, lowLabel: "−10%", highLabel: "+10%" },
  { key: "constructionCostPct", low: 10, high: -10, lowLabel: "+10%", highLabel: "−10%" },
  { key: "exitCapBps", low: 50, high: -50, lowLabel: "+50 bps", highLabel: "−50 bps" },
  { key: "hotelAdrPct", low: -10, high: 10, lowLabel: "−10%", highLabel: "+10%" },
  { key: "hotelOccupancyPts", low: -10, high: 10, lowLabel: "−10 pts", highLabel: "+10 pts" },
  { key: "interestBps", low: 100, high: -100, lowLabel: "+100 bps", highLabel: "−100 bps" },
  { key: "delayMonths", low: 6, high: 0, lowLabel: "+6 mo", highLabel: "on time" },
  { key: "officeRentPct", low: -10, high: 10, lowLabel: "−10%", highLabel: "+10%" },
  { key: "offPlanSharePts", low: -10, high: 10, lowLabel: "−10 pts", highLabel: "+10 pts" },
];

export function tornado(project: Project, sc: Sc): TornadoRow[] {
  const rows = SHOCKS.filter((s) => {
    if (project.baseAssumptions.hotel.keys <= 0 && (s.key === "hotelAdrPct" || s.key === "hotelOccupancyPts")) return false;
    if (project.baseAssumptions.office.nla <= 0 && s.key === "officeRentPct") return false;
    if (!componentsOf(project).hasResi && (s.key === "resiPricePct" || s.key === "offPlanSharePts")) return false;
    if (project.baseAssumptions.hotel.keys <= 0 && project.baseAssumptions.office.nla <= 0 && s.key === "exitCapBps") return false;
    return true;
  }).map((s) => {
    const lo = scenarioResult(project, withLever(sc, s.key, s.low)).metrics;
    const hi = scenarioResult(project, withLever(sc, s.key, s.high)).metrics;
    return {
      key: s.key,
      label: LEVER_BY_KEY[s.key].label,
      lowLabel: s.lowLabel,
      highLabel: s.highLabel,
      low: lo.equityIrr,
      high: hi.equityIrr,
      lowNpv: lo.npv,
      highNpv: hi.npv,
      range: Math.abs(hi.equityIrr - lo.equityIrr),
    };
  });
  return rows.sort((a, b) => b.range - a.range);
}

/** Solve for the lever value at which equity IRR hits `target` (bisection over the lever's range). */
export function breakeven(project: Project, sc: Sc, key: LeverKey, target: number): number | null {
  const def = LEVER_BY_KEY[key];
  const f = (v: number) => scenarioResult(project, withLever(sc, key, v)).metrics.equityIrr - target;
  // search in the adverse direction from current
  const lo = 0;
  const hi = def.adverseUp ? def.max * 3 : def.min * 3;
  let fLo = f(lo);
  const fHi = f(hi);
  if (!isFinite(fLo) || !isFinite(fHi)) return null;
  if (Math.sign(fLo) === Math.sign(fHi)) return null;
  let a = lo;
  let b = hi;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (Math.sign(fm) === Math.sign(fLo)) {
      a = m;
      fLo = fm;
    } else b = m;
  }
  return (a + b) / 2;
}

export interface AttributionStep {
  label: string;
  delta: number;
}

/** Sequential attribution of equity-IRR change from base to scenario. */
export function attribution(project: Project, sc: Sc): { base: number; final: number; steps: AttributionStep[] } {
  // One step per hand-edited assumption, then one per lever — the same breakdown the AI explains.
  const d = drivers(project, sc);
  return { base: d.base.equityIrr, final: d.final.equityIrr, steps: d.items.map((x) => ({ label: x.kind === "edit" ? x.short : x.short, delta: x.dIrr })) };
}


export interface Risk {
  id: string;
  title: string;
  severity: "High" | "Medium" | "Low";
  score: number; // 1..25
  likelihood: number; // 1..5
  impact: number; // 1..5
  category: "Market" | "Construction" | "Financing" | "Operations" | "Exit" | "Timing";
  evidence: string;
  mitigation: string;
}

/** Risks for one scenario. Pass the scenario so evidence quotes its own (revised) assumptions, not the base case's. */
export function riskRegister(r: ModelResult, base: ModelResult, project: Project, scenario?: Pick<Scenario, "levers" | "overrides">): Risk[] {
  const m = r.metrics;
  const b0 = project.baseAssumptions;
  const a = scenario ? scenarioAssumptions(project, scenario) : b0;
  const vsBase = (v: number, bv: number, fmt: (x: number) => string) => (Math.abs(v - bv) > 1e-9 ? ` (base case ${fmt(bv)}, ${v > bv ? "+" : "−"}${pct(Math.abs(v / bv - 1), 1)})` : "");
  const rateK = (v: number) => `SAR ${Math.round(v).toLocaleString()}/sqm`;
  const comp = componentsOf(project);
  const risks: Risk[] = [];
  const resiShare = m.netSalesCollections / Math.max(1, m.totalInflows);
  const postShare = m.postDevRevenue / Math.max(1, m.totalSalesRevenue);
  const tvShare = m.terminalValue / Math.max(1, m.totalInflows);
  const yearsWhere = (series: number[]) => {
    const ys = [...new Set(series.map((v, i) => (Math.abs(v) > 1 ? r.dates[i]?.getFullYear() : undefined)).filter((y): y is number => !!y))];
    return ys.length ? (ys.length === 1 ? String(ys[0]) : `${ys[0]}–${String(ys.at(-1)).slice(-2)}`) : "";
  };
  const lastDebtIdx = r.monthly.debtBalance.reduce((last, v, i) => (v > 1 ? i : last), -1);
  const debtFreeYear = lastDebtIdx >= 0 ? r.dates[Math.min(lastDebtIdx + 1, r.dates.length - 1)]?.getFullYear() : undefined;
  const push = (x: Omit<Risk, "score" | "severity">) => {
    const score = x.likelihood * x.impact;
    risks.push({ ...x, score, severity: score >= 15 ? "High" : score >= 8 ? "Medium" : "Low" });
  };
  // The costliest building type per sqm, for value-engineering advice
  const rates = [comp.hasHotel && { k: "hotel", v: a.development.hotelCost, b: b0.development.hotelCost }, comp.hasOffice && { k: "offices", v: a.development.officeCost, b: b0.development.officeCost }, comp.hasResi && { k: unitWords(project).many, v: a.development.resiCost, b: b0.development.resiCost }].filter(Boolean) as { k: string; v: number; b: number }[];
  const revisedRates = rates.filter((x) => Math.abs(x.v - x.b) > 0.5);
  const costliest = [...rates].sort((x, y) => y.v - x.v)[0];
  const costUp = revisedRates.some((x) => x.v > x.b);

  if (comp.hasResi) {
    const postYears = yearsWhere(r.monthly.postDevSales);
    push({
      id: "market",
      title: "Residential sales concentration",
      category: "Market",
      likelihood: postShare > 0.55 ? 4 : 3,
      impact: resiShare > 0.5 ? 5 : 4,
      evidence: `${pct(resiShare, 0)} of project inflows come from ${unitWords(project).one} sales; ${pct(postShare, 0)} of sales value is realised only after completion${postYears ? ` (${postYears})` : ""}.`,
      mitigation: "Phase launches and pre-sell more units, or secure bulk / institutional buyers ahead of completion.",
    });
  }
  push({
    id: "cost",
    title: "Construction cost overrun",
    category: "Construction",
    likelihood: costUp ? 4 : 3,
    impact: 4,
    evidence: `${revisedRates.length ? `This scenario uses revised construction rates — ${revisedRates.map((x) => `${x.k} ${rateK(x.v)}${vsBase(x.v, x.b, rateK)}`).join("; ")}. ` : ""}Hard cost ${sar(m.hardCost)}${Math.abs(m.hardCost - base.metrics.hardCost) > 5e4 ? ` vs ${sar(base.metrics.hardCost)} in the base case` : ""}; a further +10% on hard costs adds ≈${sar(m.hardCost * 0.1 * 1.3)} including soft costs & DMF${m.peakDebt > 1 ? ", funded by debt" : ""}.`,
    mitigation: `Fix-price (lump-sum) contracts for the core & shell${costliest ? `, value engineering of the ${costliest.k} (${rateK(costliest.v)}, the highest rate${Math.abs(costliest.v - costliest.b) > 0.5 ? " in this scenario" : ""})` : ""}${costUp ? "; re-tender or challenge the revised rates before committing" : ""}.`,
  });
  if (m.peakDebt > 1) {
    push({
      id: "funding",
      title: "Debt funding peak & refinancing",
      category: "Financing",
      likelihood: m.loanToCost > 0.45 ? 4 : 3,
      impact: m.peakDebt > 600e6 ? 4 : 3,
      evidence: `Peak debt ${sar(m.peakDebt)} (LTC ${pct(m.loanToCost)}); interest of ${sar(m.totalInterest)} is largely capitalised during construction.`,
      mitigation: "Agree committed facility headroom of 10–15% and hedge part of the SAIBOR exposure.",
    });
    push({
      id: "rate",
      title: "Interest-rate sensitivity",
      category: "Financing",
      likelihood: a.financing.saibor + a.financing.margin > b0.financing.saibor + b0.financing.margin + 1e-9 ? 4 : 3,
      impact: m.totalInterest > base.metrics.totalInterest * 1.25 ? 3 : 2,
      evidence: `Borrowing at ${pct(a.financing.saibor + a.financing.margin, 2)}${vsBase(a.financing.saibor + a.financing.margin, b0.financing.saibor + b0.financing.margin, (x) => pct(x, 2)).replace(/, [+−][\d.]+%\)$/, ")")} floating on a peak balance of ${sar(m.peakDebt)}${debtFreeYear ? `; debt is fully repaid in ${debtFreeYear}, which limits the exposure` : ""}.`,
      mitigation: "Interest-rate swap or cap on 50% of the expected peak balance.",
    });
  } else {
    push({
      id: "funding",
      title: "Funding headroom",
      category: "Financing",
      likelihood: 2,
      impact: 2,
      evidence: `No bank debt is drawn: equity and ${comp.hasResi ? "off-plan collections" : "operating cash"} cover every cost. A cost overrun or slower collections would require a facility.`,
      mitigation: "Arrange a standby facility before construction starts.",
    });
  }
  if (comp.hasHotel) {
    push({
      id: "hotel",
      title: "Hotel ramp-up and positioning",
      category: "Operations",
      likelihood: 3,
      impact: 3,
      evidence: `Hotel NOI margin rises from ${pct(r.hotelAnnual[0]?.margin ?? 0, 0)} to ${pct(r.hotelAnnual.at(-1)?.margin ?? 0, 0)}; occupancy assumed ${pct(a.hotel.occupancyY1, 0)} → ${pct(a.hotel.occupancyY3, 0)}${Math.abs(a.hotel.occupancyY3 - b0.hotel.occupancyY3) > 1e-9 ? ` (base case ${pct(b0.hotel.occupancyY1, 0)} → ${pct(b0.hotel.occupancyY3, 0)})` : ""} at ADR SAR ${Math.round(a.hotel.adr).toLocaleString()}${vsBase(a.hotel.adr, b0.hotel.adr, (x) => `SAR ${Math.round(x).toLocaleString()}`)}.`,
      mitigation: "Secure a branded operator with performance guarantees and a key-money contribution.",
    });
  }
  if (m.terminalValue > 0) {
    push({
      id: "exit",
      title: "Exit value dependence",
      category: "Exit",
      likelihood: 3,
      impact: tvShare > 0.15 ? 4 : 2,
      evidence: `Exit value ${sar(m.terminalValue)} = ${pct(tvShare, 0)} of inflows at a ${pct(a.financing.exitCapRate, 2)} cap rate${Math.abs(a.financing.exitCapRate - b0.financing.exitCapRate) > 1e-9 ? ` (base case ${pct(b0.financing.exitCapRate, 2)})` : ""} on forward NOI of ${sar(m.exitNoi * (1 + a.financing.exitNoiGrowth))}.`,
      mitigation: `Test REIT appetite early; consider a forward sale${comp.hasHotel ? " or sale-and-leaseback of the hotel" : " of the income-producing assets"}.`,
    });
  }
  push({
    id: "timing",
    title: "Long payback / delivery timing",
    category: "Timing",
    likelihood: isFinite(m.paybackMonth) ? 2 : 4,
    impact: 3,
    evidence: isFinite(m.paybackMonth)
      ? `Investor payback in month ${m.paybackMonth} (${m.paybackYears.toFixed(1)} yrs); no distributions before completion.`
      : `Investors do not recover their equity within the hold period in this case.`,
    mitigation: "Milestone-based programme management; liquidated damages in the EPC contract.",
  });

  const irrOf = (v: number) => (isFinite(v) ? v : -Infinity);
  if (irrOf(m.equityIrr) < base.metrics.equityIrr - 0.02) {
    push({
      id: "scenario",
      title: "Scenario materially below base case",
      category: "Market",
      likelihood: 4,
      impact: 4,
      evidence: `Equity IRR ${isFinite(m.equityIrr) ? pct(m.equityIrr) : "not meaningful (equity not recovered)"} vs ${pct(base.metrics.equityIrr)} in the base case.`,
      mitigation: "Revisit pricing, cost plan and phasing before committing capital.",
    });
  }
  return risks.sort((a, b) => b.score - a.score);
}

export interface ReviewFlag {
  id: string;
  title: string;
  detail: string;
  level: "review" | "watch" | "ok";
  href: string;
}

/** Assumptions worth a second look (shown on dashboard & overview). */
export function reviewFlags(project: Project, r: ModelResult): ReviewFlag[] {
  if (project.engine !== "corniche") {
    return [
      { id: "illus", title: "Illustrative model", detail: "Figures come from the simplified template and have not been validated against a workbook.", level: "watch", href: `/projects/${project.id}/model` },
    ];
  }
  const a = project.baseAssumptions;
  const perKey = (a.development.hotelCost * a.development.gfa * a.development.hotelShare) / a.hotel.keys;
  return [
    { id: "hotel-cost", title: "Hotel construction cost", detail: `SAR ${Math.round(a.development.hotelCost).toLocaleString()}/sqm ≈ SAR ${(perKey / 1e6).toFixed(2)}M per key — 3.5× the residential rate.`, level: "review", href: `/projects/${project.id}/model?group=development` },
    { id: "premium", title: "Completed-unit price premium", detail: `${pct(a.residential.postDevPremium, 2)} uplift in 2031 (precise value suggests it was solved to a price target).`, level: "review", href: `/projects/${project.id}/model?group=residential` },
    { id: "unsold", title: "60% of apartments sold after completion", detail: `${Math.round(r.metrics.postDevUnits)} units / ${sar(r.metrics.postDevRevenue)} depend on 2031–32 market conditions.`, level: "watch", href: `/projects/${project.id}/scenarios` },
    { id: "exit", title: "Exit cap rate", detail: `${pct(a.financing.exitCapRate, 2)} on forward NOI — ±50 bps moves equity IRR by ≈0.5 pt.`, level: "watch", href: `/projects/${project.id}/model?group=financing` },
    { id: "grace", title: "Hotel opening grace period", detail: "First 6 months of hotel NOI (SAR 5.6M) are excluded in the workbook.", level: "ok", href: `/projects/${project.id}/model?group=hotel` },
  ];
}

/**
 * Lever value at which equity IRR equals `target`, scanning from `from` towards `to`
 * in `step` increments until the sign changes, then bisecting. Returns null if not reached.
 */
export function solveLever(project: Project, sc: Sc, key: LeverKey, target: number, from: number, to: number, step = 2.5): number | null {
  const f = (v: number) => scenarioResult(project, { ...sc, levers: { ...sc.levers, [key]: v } as Levers }).metrics.equityIrr - target;
  const dir = Math.sign(to - from) || 1;
  let a = from;
  let fa = f(a);
  if (!isFinite(fa)) return null;
  if (Math.abs(fa) < 1e-7) return a;
  for (let v = from + dir * step; dir > 0 ? v <= to + 1e-9 : v >= to - 1e-9; v += dir * step) {
    const fv = f(v);
    if (!isFinite(fv)) return null;
    if (Math.sign(fv) !== Math.sign(fa)) {
      let lo = a;
      let hi = v;
      let flo = fa;
      for (let i = 0; i < 30; i++) {
        const m = (lo + hi) / 2;
        const fm = f(m);
        if (!isFinite(fm)) break;
        if (Math.sign(fm) === Math.sign(flo)) {
          lo = m;
          flo = fm;
        } else hi = m;
      }
      return (lo + hi) / 2;
    }
    a = v;
    fa = fv;
  }
  return null;
}
