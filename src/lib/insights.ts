/**
 * Simulated AI financial analyst.
 *
 * Deterministic: every answer is produced by re-running the platform engine
 * (tornado sensitivities, break-even solves, IRR attribution, risk register)
 * and wording the result. No external AI service is called.
 */
import type { Project, Scenario } from "./data/projects";
import type { ModelMetrics } from "./engine/types";
import { attribution, riskRegister, solveLever, tornado, type Risk, type TornadoRow } from "./analysis";
import { activeLevers, countOverrides, formatLever, LEVER_DEFS, type LeverKey, type Levers } from "./levers";
import { multiple, pct, sar } from "./format";
import { baseResult, scenarioAssumptions, scenarioResult } from "./results";
import { componentsOf, driverLine, drivers, type Driver } from "./changes";
import { unitWords } from "./data/projects";

export type IntentId =
  | "drivers"
  | "construction"
  | "prices"
  | "best"
  | "risks"
  | "explain"
  | "hotel"
  | "financing"
  | "exit"
  | "delay"
  | "board"
  | "fallback";

export interface AnswerMetric {
  label: string;
  value: string;
  delta?: string;
  tone?: "pos" | "neg" | "flat";
}

export type AnswerVisual =
  | { type: "tornado"; rows: TornadoRow[]; base: number }
  | { type: "attribution"; base: number; final: number; steps: { label: string; delta: number }[]; baseLabel: string; finalLabel: string }
  | { type: "bars"; items: { label: string; value: number; color: string; highlight?: boolean; sub?: string }[]; format: "pct" | "sarM"; reference?: number; referenceLabel?: string }
  | { type: "risks"; risks: Risk[] };

export interface Answer {
  id: string;
  intent: IntentId;
  question: string;
  headline: string;
  paragraphs: string[];
  bullets?: string[];
  /** Management recommendations and alternatives */
  recommendations?: string[];
  metrics?: AnswerMetric[];
  visual?: AnswerVisual;
  followUps: { label: string; intent: IntentId; params?: AskParams }[];
  sources: string[];
  scenarioLabel: string;
  params?: AskParams;
}

export interface AskParams {
  pct?: number;
  a?: string; // scenario id
  b?: string; // scenario id
}

export interface InsightContext {
  project: Project;
  scenarios: Scenario[];
  focus: Scenario;
}

export const SUGGESTED: { intent: IntentId; label: string; params?: AskParams }[] = [
  { intent: "drivers", label: "What are the main drivers of IRR?" },
  { intent: "construction", label: "What happens if construction costs increase by 10%?", params: { pct: 10 } },
  { intent: "prices", label: "What if residential prices fall by 10%?", params: { pct: -10 } },
  { intent: "best", label: "Which scenario performs best?" },
  { intent: "risks", label: "What are the key financial risks?" },
  { intent: "explain", label: "Explain the differences between scenario A and B" },
  { intent: "hotel", label: "How much does the hotel contribute to value?" },
  { intent: "financing", label: "How sensitive are returns to interest rates?" },
  { intent: "exit", label: "How dependent are returns on the exit value?" },
  { intent: "delay", label: "What is the impact of a 6-month delay?" },
  { intent: "board", label: "Summarise this scenario for the board" },
];

/** Suggested questions that apply to this project (no hotel questions for a villa scheme, no price questions without units for sale). */
export function suggestedFor(project: Project, scenarioCount = 2) {
  const c = componentsOf(project);
  return SUGGESTED.filter((s) => {
    if (s.intent === "hotel") return c.hasHotel;
    if (s.intent === "prices") return c.hasResi;
    if (s.intent === "exit") return c.hasHotel || c.hasOffice;
    if (s.intent === "explain") return scenarioCount > 1;
    return true;
  }).map((s) => (s.intent === "prices" && unitWords(project).one !== "unit" ? { ...s, label: `What if ${unitWords(project).one} prices fall by 10%?` } : s));
}

// ---------------------------------------------------------------- helpers

const pts = (v: number, d = 2) => (Number.isFinite(v) ? `${v >= 0 ? "+" : "−"}${Math.abs(v * 100).toFixed(d)} pts` : "n/m");
/** IRR for prose: when investors never recover their equity there is no IRR to quote. */
const irrText = (v: number, d = 2) => (Number.isFinite(v) ? pct(v, d) : "no positive return (investors do not recover their equity)");
const irrRank = (v: number) => (Number.isFinite(v) ? v : -Infinity);
const clampPct = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** The hard-cost categories a project actually has, for prose. */
function costScope(project: Project) {
  const c = componentsOf(project);
  return [c.hasHotel && "hotel", c.hasOffice && "offices", c.hasResi && unitWords(project).many, "parking", "landscaping"].filter(Boolean).join(", ");
}
const dM = (v: number) => `${v >= 0 ? "+" : "−"}SAR ${Math.abs(v / 1e6).toFixed(1)} M`;
const toneOf = (v: number, up = true): "pos" | "neg" | "flat" => (Math.abs(v) < 1e-9 ? "flat" : (v > 0) === up ? "pos" : "neg");
const scLabel = (s: Scenario) => `Scenario ${s.code} — ${s.name}`;
const changed = (xs: [string, number][]) => xs.filter(([, v]) => Math.abs(v) >= 5e4).map(([k, v]) => `${k} ${dM(v)}`).join(", ");
const withLevers = (s: Scenario, p: Partial<Levers>) => ({ levers: { ...s.levers, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (s.levers[k as LeverKey] ?? 0) + (v as number)])) } as Levers, overrides: s.overrides });
const SRC_ENGINE = "Platform engine · 85 monthly periods (Month 0 + 84 months) reconciled to Al Corniche Project_20261218.xlsm";
const SRC_SIMPLE = "Simplified illustrative engine (not workbook-validated)";

function headlineMetrics(m: ModelMetrics, b?: ModelMetrics): AnswerMetric[] {
  const row = (label: string, v: number, bv: number | undefined, f: (x: number) => string, fd: (x: number) => string, up = true): AnswerMetric => ({
    label,
    value: f(v),
    delta: bv !== undefined && Math.abs(v - bv) > 1e-9 ? fd(v - bv) : undefined,
    tone: bv !== undefined ? toneOf(v - bv, up) : undefined,
  });
  return [
    row("Equity IRR", m.equityIrr, b?.equityIrr, (x) => pct(x, 2), (x) => pts(x)),
    row("NPV @ 10%", m.npv, b?.npv, (x) => sar(x, { unit: "M" }), dM),
    row("MoIC", m.moic, b?.moic, (x) => multiple(x), (x) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2)}x`),
    row("Peak debt", m.peakDebt, b?.peakDebt, (x) => sar(x, { unit: "M" }), dM, false),
  ];
}

type Topic = "cost" | "rate" | "price" | "delay" | "hotel" | "office" | "exit" | "funding" | "other";
const TOPIC_OF_LEVER: Record<LeverKey, Topic> = {
  constructionCostPct: "cost",
  delayMonths: "delay",
  resiPricePct: "price",
  offPlanSharePts: "price",
  hotelOccupancyPts: "hotel",
  hotelAdrPct: "hotel",
  officeRentPct: "office",
  interestBps: "rate",
  exitCapBps: "exit",
};
function topicOf(d: Driver): Topic {
  if (d.lever) return TOPIC_OF_LEVER[d.lever];
  const k = d.field?.key ?? "";
  const g = d.field?.group;
  if (/Cost$|Rate$|Pct$/.test(k) && g === "development" && k !== "landRate") return "cost";
  if (k === "constructionDuration" || k === "designDuration") return "delay";
  if (g === "residential") return "price";
  if (g === "hotel") return "hotel";
  if (g === "office") return "office";
  if (["saibor", "margin", "bankFeePct"].includes(k)) return "rate";
  if (["exitCapRate", "exitNoiGrowth"].includes(k)) return "exit";
  if (g === "financing") return "funding";
  return "other";
}
const TOPIC_REC: Record<Topic, string> = {
  cost: "**Construction cost** — tender core & shell as a lump-sum / guaranteed-maximum-price contract, value-engineer the most expensive fit-out (the highest cost per sqm) and keep contingency at 5% or more until tender returns are in.",
  rate: "**Interest rate** — hedge 50–75% of the facility with an interest-rate swap or cap before first drawdown, negotiate the margin, and size the facility with 10–15% headroom over modelled peak debt.",
  price: "**Sales pricing** — soft-launch a first phase to test price points, protect value with phased releases rather than discounts, and track absorption against the plan each quarter.",
  delay: "**Programme** — appoint the contractor early (ECI), pre-order long-lead items and secure liquidated damages that cover at least the extra interest of a delay.",
  hotel: "**Hotel** — seek an operator performance test or key-money contribution, and benchmark the occupancy ramp-up against comparable Jeddah openings.",
  office: "**Offices** — target a pre-let with an anchor tenant before completion and stagger lease expiries.",
  exit: "**Exit** — keep alternative exits open (REIT sale, forward sale, extended hold) and test the cap rate against recent Saudi hospitality and office transactions.",
  funding: "**Funding structure** — confirm equity commitments and drawdown timing with co-investors before financial close.",
  other: "**Assumption evidence** — support every edited assumption with market evidence or a quote before investment committee.",
};

/** Recommendations and alternatives tailored to what the scenario changes and its current returns. */
function recommend(ctx: InsightContext, ds: Driver[], extraTopics: Topic[] = []): string[] {
  const { project, focus } = ctx;
  const m = scenarioResult(project, focus).metrics;
  const bm = baseResult(project).metrics;
  const hurdle = project.baseAssumptions.financing.hurdleRate;
  const out: string[] = [];
  // Topics: the adverse changes first (largest IRR loss), then any extra topics asked about
  const adverse = [...ds].filter((d) => d.dIrr < -1e-5).sort((a, b) => a.dIrr - b.dIrr);
  const topics: Topic[] = [];
  for (const d of adverse) if (!topics.includes(topicOf(d))) topics.push(topicOf(d));
  const comp = componentsOf(project);
  for (const t of extraTopics) if (!topics.includes(t) && !(t === "hotel" && !comp.hasHotel) && !(t === "office" && !comp.hasOffice) && !(t === "price" && !comp.hasResi)) topics.push(t);
  for (const t of topics.slice(0, 3)) out.push(t === "cost" && componentsOf(project).hasHotel ? TOPIC_REC.cost.replace("the most expensive fit-out", "the hotel fit-out") : TOPIC_REC[t]);
  // Quantified alternatives
  const worst = adverse[0];
  if (worst) out.push(`**Biggest lever to recover value:** reversing “${worst.label}” alone would add back about ${pts(-worst.dIrr)} of equity IRR and ${dM(-worst.dNpv).replace("+", "")} of NPV.`);
  const target = m.equityIrr < hurdle ? hurdle : !focus.isBase && m.equityIrr < bm.equityIrr - 1e-4 ? bm.equityIrr : null;
  if (target !== null) {
    const price = solveLever(project, focus, "resiPricePct", target, focus.levers.resiPricePct, focus.levers.resiPricePct + 40, 1);
    const cost = solveLever(project, focus, "constructionCostPct", target, focus.levers.constructionCostPct, focus.levers.constructionCostPct - 40, 1);
    const what = target === hurdle ? `reach the ${pct(hurdle, 0)} hurdle` : `restore the base case IRR of ${pct(bm.equityIrr, 2)}`;
    const alts = [
      price !== null ? `residential prices about ${(price - focus.levers.resiPricePct).toFixed(1)}% higher` : null,
      cost !== null ? `construction costs about ${Math.abs(cost - focus.levers.constructionCostPct).toFixed(1)}% lower` : null,
    ].filter(Boolean);
    if (alts.length) out.push(`**Alternatives:** to ${what}, the scheme would need ${alts.join(", or ")} — either on its own.`);
  } else if (m.equityIrr >= hurdle) {
    const be = solveLever(project, focus, "constructionCostPct", hurdle, focus.levers.constructionCostPct, focus.levers.constructionCostPct + 100);
    if (be !== null) out.push(`**Headroom:** equity IRR stays above the ${pct(hurdle, 0)} hurdle until construction costs rise a further ${(be - focus.levers.constructionCostPct).toFixed(1)}%.`);
  }
  return out;
}

/** "Scenario G includes: …" — so what-if answers always state the starting point in full. */
function startingPoint(ctx: InsightContext, ds: Driver[]): string | null {
  const { focus } = ctx;
  if (focus.isBase || ds.length === 0) return null;
  return `**Starting point — Scenario ${focus.code} already includes ${ds.length} change${ds.length > 1 ? "s" : ""} vs the base case:** ${ds.map((d) => `${d.label} (${pts(d.dIrr)})`).join("; ")}. The figures below are measured on top of these.`;
}

let seq = 0;
const nextId = () => `ans-${Date.now().toString(36)}-${(seq++).toString(36)}`;

// ---------------------------------------------------------------- router

export function route(text: string, ctx: InsightContext): { intent: IntentId; params: AskParams } {
  const t = text.toLowerCase();
  const num = t.match(/(-|minus |down |fall(?:s)? (?:by )?|drop(?:s)? (?:by )?|decrease(?:s)? (?:by )?)?\s*(\d+(?:\.\d+)?)\s*(%|percent|pct)/);
  let p: number | undefined;
  if (num) {
    p = parseFloat(num[2]);
    if (num[1] || /fall|drop|decreas|lower|declin|reduc/.test(t)) p = -Math.abs(p);
  }
  const letters: string[] = [];
  for (const c of t.matchAll(/\b(?:scenarios?|cases?|and|vs\.?|versus|&|with|between|explain|compare)\s+([a-h])\b|\b([a-h])(?=\s+(?:and|vs\.?|versus|&)\s)/g)) {
    const x = (c[1] ?? c[2])!.toUpperCase();
    if (!letters.includes(x)) letters.push(x);
  }
  const byCode = (c: string) => ctx.scenarios.find((s) => s.code === c)?.id;

  if (/explain|differen|differ|versus|\bvs\b|compare/.test(t) && letters.length) {
    const a = byCode(letters[0]);
    const b = letters[1] ? byCode(letters[1]) : undefined;
    return { intent: "explain", params: { a, b } };
  }
  if (/board|executive|summar|memo|brief/.test(t)) return { intent: "board", params: {} };
  if (/risk|threat|downside|worry|concern/.test(t)) return { intent: "risks", params: {} };
  if (/best|which scenario|highest|prefer|recommend|rank|optimal/.test(t)) return { intent: "best", params: {} };
  if (/driver|sensitiv|matter|most impact|biggest|tornado|what drives/.test(t)) return { intent: "drivers", params: {} };
  if (/construct|capex|build cost|hard cost|overrun|cost/.test(t)) return { intent: "construction", params: { pct: p !== undefined ? Math.abs(p) * (/decreas|lower|fall|drop|reduc|cheaper|save/.test(t) ? -1 : 1) : 10 } };
  if (/price|selling|sales value|apartment|residential|absorption/.test(t)) return { intent: "prices", params: { pct: p ?? -10 } };
  if (/hotel|occupan|adr|room|hospitality|keys/.test(t)) return { intent: "hotel", params: {} };
  if (/interest|debt|financ|loan|saibor|borrow|leverage|bank/.test(t)) return { intent: "financing", params: {} };
  if (/exit|cap rate|terminal|reit|sale of the asset/.test(t)) return { intent: "exit", params: {} };
  if (/delay|late|programme|schedule|timeline|slip/.test(t)) return { intent: "delay", params: {} };
  if (/explain|why/.test(t)) return { intent: "explain", params: {} };
  return { intent: "fallback", params: {} };
}

// ---------------------------------------------------------------- answers

export function ask(ctx: InsightContext, intent: IntentId, params: AskParams = {}, question?: string): Answer {
  const ans = answer(ctx, intent, params, question);
  const ds = drivers(ctx.project, ctx.focus).items;
  const start = startingPoint(ctx, ds);
  if (start && !["explain", "best", "board"].includes(ans.intent)) ans.paragraphs = [start, ...ans.paragraphs];
  if (!ans.recommendations && ["drivers", "risks", "hotel", "exit", "delay", "prices", "financing", "construction"].includes(ans.intent)) {
    const extra: Record<string, Topic[]> = { construction: ["cost"], prices: ["price"], financing: ["rate", "funding"], hotel: ["hotel"], exit: ["exit"], delay: ["delay"], risks: ["price", "cost"], drivers: [] };
    ans.recommendations = recommend(ctx, ds, extra[ans.intent]);
  }
  return ans;
}

function answer(ctx: InsightContext, intent: IntentId, params: AskParams = {}, question?: string): Answer {
  const { project, focus } = ctx;
  const sa = scenarioAssumptions(project, focus);
  const base = ctx.scenarios.find((s) => s.isBase) ?? focus;
  const r = scenarioResult(project, focus);
  const m = r.metrics;
  const bm = baseResult(project).metrics;
  const validated = project.engine === "corniche";
  const sources = [validated ? SRC_ENGINE : SRC_SIMPLE, `Context: ${scLabel(focus)}`];
  const hurdle = project.baseAssumptions.financing.hurdleRate;
  const q = question ?? SUGGESTED.find((s) => s.intent === intent)?.label ?? "Question";
  const common = { id: nextId(), intent, question: q, scenarioLabel: scLabel(focus), sources, params };
  const hasHotel = project.baseAssumptions.hotel.keys > 0;

  switch (intent) {
    case "drivers": {
      const rows = tornado(project, focus);
      const [d1, d2, d3] = rows;
      const salesShare = m.netSalesCollections / m.totalInflows;
      return {
        ...common,
        headline: `The dominant driver is ${d1.label.toLowerCase()} — a ±10% swing moves equity IRR across a ${(d1.range * 100).toFixed(1)}-point range.`,
        paragraphs: [
          `Starting from an equity IRR of **${pct(m.equityIrr, 2)}** in ${scLabel(focus)}, I flexed each input independently and re-ran the full monthly model ${rows.length * 2} times.`,
          `**${d1.label}** matters most (${d1.lowLabel}: ${pct(d1.low, 1)} · ${d1.highLabel}: ${pct(d1.high, 1)}), followed by **${d2?.label.toLowerCase()}** (range ${(d2?.range * 100).toFixed(1)} pts)${d3 ? ` and **${d3.label.toLowerCase()}** (${(d3.range * 100).toFixed(1)} pts)` : ""}.`,
          componentsOf(project).hasResi
            ? `The reason is structural: **${pct(salesShare, 0)} of project inflows come from ${unitWords(project).one === "unit" ? "residential" : unitWords(project).one.split(" ")[0]} sales**, and ${pct(m.postDevRevenue / Math.max(1, m.totalSalesRevenue), 0)} of that sales value is only realised after completion — so price and cost assumptions flow almost one-for-one into the equity return${m.loanToCost > 0.005 ? `, amplified by ${pct(m.loanToCost, 0)} loan-to-cost leverage` : ""}.`
            : `The reason is structural: value comes from operating income and the exit value (**${pct(m.terminalValue / Math.max(1, m.totalInflows), 0)} of project inflows** come from the exit) — income, cost and the exit cap rate drive the equity return${m.loanToCost > 0.005 ? `, amplified by ${pct(m.loanToCost, 0)} loan-to-cost leverage` : ""}.`,
        ],
        bullets: [
          `Least sensitive: ${rows.at(-1)?.label.toLowerCase()} (range ${((rows.at(-1)?.range ?? 0) * 100).toFixed(2)} pts).`,
          m.peakDebt > 1 ? `Interest-rate exposure is muted because debt is fully repaid by ${validated ? "2033 via the 70% cash sweep" : "the end of the hold"}.` : `No bank debt is drawn in this scenario, so interest rates have no effect.`,
        ],
        visual: { type: "tornado", rows, base: m.equityIrr },
        followUps: [
          { label: "Break-even construction cost", intent: "construction", params: { pct: 10 } },
          { label: "What if prices fall 10%?", intent: "prices", params: { pct: -10 } },
          { label: "Key risks", intent: "risks" },
        ],
      };
    }

    case "construction": {
      const asked = params.pct ?? 10;
      const p = clampPct(asked, -50, 100);
      const s = scenarioResult(project, withLevers(focus, { constructionCostPct: p })).metrics;
      const capNote = p !== asked ? ` (I capped the ${Math.abs(asked)}% you asked for at ${Math.abs(p)}%, the widest range the model tests)` : "";
      const be = solveLever(project, focus, "constructionCostPct", hurdle, focus.levers.constructionCostPct, focus.levers.constructionCostPct + 100);
      const offset = solveLever(project, withLevers(focus, { constructionCostPct: p }), "resiPricePct", m.equityIrr, focus.levers.resiPricePct, focus.levers.resiPricePct + (p >= 0 ? 40 : -40), 1);
      const dir = p >= 0 ? "increase" : "decrease";
      return {
        ...common,
        headline: Number.isFinite(s.equityIrr) && Number.isFinite(m.equityIrr)
          ? `${focus.isBase ? "A" : `On top of Scenario ${focus.code}, a`} ${Math.abs(p)}% construction cost ${dir} ${p >= 0 ? "cuts" : "lifts"} equity IRR by ${Math.abs((s.equityIrr - m.equityIrr) * 100).toFixed(2)} pts to ${pct(s.equityIrr, 2)}.`
          : `${focus.isBase ? "A" : `On top of Scenario ${focus.code}, a`} ${Math.abs(p)}% construction cost ${dir} leaves equity IRR at ${irrText(s.equityIrr)}.`,
        paragraphs: [
          `Applying ${p >= 0 ? "+" : ""}${p}% to every hard-cost rate (${costScope(project)})${capNote} changes total development cost by **${dM(s.totalDevelopmentCost - m.totalDevelopmentCost)}** to ${sar(s.totalDevelopmentCost)}. Contingency, design, soft costs and the development management fee are percentages of hard cost, so they move with it.`,
          `Because the shortfall is debt-funded, **peak debt ${p >= 0 ? "rises" : "falls"} by ${dM(s.peakDebt - m.peakDebt).replace("+", "")}** and interest cost by ${dM(s.totalInterest - m.totalInterest).replace("+", "")}. NPV @ 10% moves from ${sar(m.npv)} to **${sar(s.npv)}**.`,
          be !== null
            ? `**Break-even:** costs can rise by about **${(be - focus.levers.constructionCostPct).toFixed(1)}%** before equity IRR falls to the ${pct(hurdle, 0)} incentive hurdle.`
            : `Equity IRR stays above the ${pct(hurdle, 0)} hurdle even with a very large cost overrun in this scenario.`,
        ],
        bullets: offset !== null && p > 0 ? [`To fully offset a ${p}% overrun, residential prices would need to rise by about ${(offset - focus.levers.resiPricePct).toFixed(1)}%.`] : undefined,
        metrics: headlineMetrics(s, m),
        followUps: [
          { label: "Create this as a scenario", intent: "construction", params: { pct: p } },
          { label: "Main IRR drivers", intent: "drivers" },
          { label: "Financing sensitivity", intent: "financing" },
        ],
      };
    }

    case "prices": {
      if (!componentsOf(project).hasResi) {
        return { ...common, headline: `${project.name} has no ${unitWords(project).many} for sale, so selling prices do not affect its returns.`, paragraphs: [`Value comes from ${[hasHotel && "hotel operations", project.baseAssumptions.office.nla > 0 && "office leasing"].filter(Boolean).join(" and ")} and the exit value. Try the exit cap rate or the main drivers instead.`], followUps: [{ label: "Main IRR drivers", intent: "drivers" }, { label: "Exit value sensitivity", intent: "exit" }] };
      }
      const askedP = params.pct ?? -10;
      const p = clampPct(askedP, -60, 60);
      const s = scenarioResult(project, withLevers(focus, { resiPricePct: p })).metrics;
      const be = solveLever(project, focus, "resiPricePct", hurdle, focus.levers.resiPricePct, focus.levers.resiPricePct - 60, 1);
      return {
        ...common,
        headline: `${focus.isBase ? "" : `On top of Scenario ${focus.code}, `}${focus.isBase ? "Residential" : "residential"} prices ${p < 0 ? "falling" : "rising"} ${Math.abs(p)}% ${p < 0 ? "reduces" : "raises"} equity IRR to ${irrText(s.equityIrr)}${Number.isFinite(s.equityIrr) && Number.isFinite(m.equityIrr) ? ` (${pts(s.equityIrr - m.equityIrr)})` : ""}.`,
        paragraphs: [
          `A ${p > 0 ? "+" : "−"}${Math.abs(p)}% change in selling prices${p !== askedP ? ` (capped from the ${Math.abs(askedP)}% you asked for)` : ""} flows through both off-plan and completed-unit sales (the completed-unit premium is applied on top), changing gross sales value by **${dM(s.totalSalesRevenue - m.totalSalesRevenue)}**.`,
          `Off-plan buyers pay in construction milestones, so lower prices also mean **less early cash**: peak debt moves to ${sar(s.peakDebt)} (${dM(s.peakDebt - m.peakDebt)}) and investor payback shifts to month ${isFinite(s.paybackMonth) ? s.paybackMonth : "—"} (from ${isFinite(m.paybackMonth) ? m.paybackMonth : "—"}).`,
          be !== null
            ? `**Break-even:** prices can fall by about **${Math.abs(be - focus.levers.resiPricePct).toFixed(1)}%** before equity IRR reaches the ${pct(hurdle, 0)} hurdle.`
            : m.equityIrr < hurdle ? `Equity IRR is already below the ${pct(hurdle, 0)} hurdle in this scenario.` : `Equity IRR does not reach the ${pct(hurdle, 0)} hurdle within a 60% price decline.`,
        ],
        metrics: headlineMetrics(s, m),
        followUps: [
          { label: "Compare with a cost overrun", intent: "construction", params: { pct: 10 } },
          { label: "Which scenario performs best?", intent: "best" },
          { label: "Key risks", intent: "risks" },
        ],
      };
    }

    case "best": {
      const ranked = ctx.scenarios
        .map((s) => ({ s, m: scenarioResult(project, s).metrics }))
        .sort((a, b) => irrRank(b.m.equityIrr) - irrRank(a.m.equityIrr));
      const top = ranked[0];
      const worst = ranked.at(-1)!;
      const npvTop = [...ranked].sort((a, b) => b.m.npv - a.m.npv)[0];
      return {
        ...common,
        headline: `${scLabel(top.s)} delivers the highest equity IRR at ${pct(top.m.equityIrr, 2)}${npvTop.s.id === top.s.id ? " and the highest NPV" : ""}.`,
        paragraphs: [
          `I ranked all ${ranked.length} scenarios for ${project.name} by investor equity IRR after fees and incentive. The spread between best and worst is **${((top.m.equityIrr - worst.m.equityIrr) * 100).toFixed(2)} pts** (${scLabel(worst.s)} at ${pct(worst.m.equityIrr, 2)}).`,
          top.s.isBase
            ? `Every stress scenario reduces returns relative to the base case — the useful question for the committee is **how much downside is tolerable**: ${ranked.filter((x) => x.m.equityIrr >= hurdle).length} of ${ranked.length} scenarios stay above the ${pct(hurdle, 0)} hurdle.`
            : `${scLabel(top.s)} beats the base case by ${pts(top.m.equityIrr - bm.equityIrr)} — check that its assumptions (${activeLevers(top.s.levers).map((d) => `${d.short} ${formatLever(d, top.s.levers[d.key])}`).join(", ") || "detailed edits"}) are achievable before selecting it.`,
          npvTop.s.id !== top.s.id ? `On NPV @ 10%, ${scLabel(npvTop.s)} ranks first (${sar(npvTop.m.npv)}).` : `It also leads on NPV @ 10% (${sar(top.m.npv)}) and MoIC (${multiple(top.m.moic)}).`,
        ],
        visual: {
          type: "bars",
          format: "pct",
          reference: hurdle,
          referenceLabel: `${pct(hurdle, 0)} hurdle`,
          items: ranked.map((x) => ({ label: `${x.s.code} · ${x.s.name}`, value: x.m.equityIrr, color: x.s.color, highlight: x.s.id === top.s.id, sub: `NPV ${sar(x.m.npv)}` })),
        },
        followUps: [
          { label: `Explain ${worst.s.code} vs base`, intent: "explain", params: { a: worst.s.id, b: base.id } },
          { label: "Main IRR drivers", intent: "drivers" },
          { label: "Board summary", intent: "board" },
        ],
      };
    }

    case "risks": {
      const risks = riskRegister(r, baseResult(project), project, focus);
      const high = risks.filter((x) => x.severity === "High");
      return {
        ...common,
        headline: `${high.length ? `${high.length} high-severity risk${high.length > 1 ? "s" : ""}` : "No high-severity risks"} — the largest is ${risks[0].title.toLowerCase()}.`,
        paragraphs: [
          `I scored ${risks.length} risks on likelihood × impact using the live outputs of ${scLabel(focus)}. ${componentsOf(project).hasResi ? `The profile is typical of a **for-sale-led ${project.type.toLowerCase()} scheme**: value is concentrated in ${unitWords(project).one} sales and construction delivery${m.peakDebt > 1 ? ", while financing risk is contained by the cash sweep" : ""}.` : `The profile is typical of an **income-producing ${[hasHotel && "hotel", project.baseAssumptions.office.nla > 0 && "office"].filter(Boolean).join(" and ")} asset**: value depends on ${[hasHotel && "hotel trading", project.baseAssumptions.office.nla > 0 && "office leasing"].filter(Boolean).join(" and ")} income, construction delivery and the exit value${m.peakDebt > 1 ? ", with debt repaid from operating cash and the exit sale" : ""}.`}`,
          `${risks[0].evidence}`,
        ],
        visual: { type: "risks", risks },
        followUps: [
          { label: "What if prices fall 10%?", intent: "prices", params: { pct: -10 } },
          { label: "Construction cost +10%", intent: "construction", params: { pct: 10 } },
          ...(hasHotel ? [{ label: "Hotel contribution", intent: "hotel" as IntentId }] : []),
        ],
      };
    }

    case "explain": {
      const a = ctx.scenarios.find((s) => s.id === params.a) ?? (focus.isBase ? ctx.scenarios.find((s) => !s.isBase) : focus) ?? focus;
      const b = ctx.scenarios.find((s) => s.id === params.b && s.id !== a.id) ?? base;
      const ref = a.isBase && b.id !== a.id ? b : a; // explain the non-base one against the base
      const other = ref.id === a.id ? b : a;
      const am = scenarioResult(project, ref).metrics;
      const om = scenarioResult(project, other).metrics;
      const att = other.isBase ? attribution(project, ref) : null;
      const refDs = drivers(project, ref).items;
      const otherDs = other.isBase ? [] : drivers(project, other).items;
      const dIrr = am.equityIrr - om.equityIrr;
      const n = refDs.length;
      return {
        ...common,
        question: question ?? `Explain the differences between scenario ${other.code} and ${ref.code}`,
        headline: `${scLabel(ref)} ${dIrr < 0 ? "returns" : "adds"} ${Math.abs(dIrr * 100).toFixed(2)} pts ${dIrr < 0 ? "less" : "more"} equity IRR than ${other.code} (${pct(am.equityIrr, 2)} vs ${pct(om.equityIrr, 2)}).`,
        paragraphs: [
          n
            ? `**What changed:** Scenario ${ref.code} differs from the base case in **${n} assumption${n > 1 ? "s" : ""}**. Each is listed below with its own impact, layered in the order the model applies them (detailed edits first, then levers), so the individual impacts add up to the total.${otherDs.length ? ` For reference, ${other.code} itself changes ${otherDs.map((d) => d.label).join("; ")}.` : ""}`
            : `**What changed:** Scenario ${ref.code} uses base case assumptions throughout${otherDs.length ? `, while ${other.code} changes ${otherDs.map((d) => d.label).join("; ")}` : ""}.`,
          `**Cost & funding:** ${changed([["development cost", am.totalDevelopmentCost - om.totalDevelopmentCost], ["peak debt", am.peakDebt - om.peakDebt], ["interest", am.totalInterest - om.totalInterest]]) || "unchanged"}.`,
          `**Value:** ${changed([["sales value", am.totalSalesRevenue - om.totalSalesRevenue], ["operating NOI", am.totalNoi - om.totalNoi], ["exit value", am.terminalValue - om.terminalValue]]) || "gross value unchanged"}. Net profit to investors moves by **${dM(am.netProfit - om.netProfit)}** and NPV @ 10% by **${dM(am.npv - om.npv)}**.`,
          `**Timing:** payback month ${isFinite(am.paybackMonth) ? am.paybackMonth : "—"} vs ${isFinite(om.paybackMonth) ? om.paybackMonth : "—"}; the developer incentive changes by ${dM(am.incentive - om.incentive)} because it is linked to value created above the ${pct(hurdle, 0)} hurdle.`,
        ],
        bullets: refDs.map(driverLine),
        recommendations: recommend({ ...ctx, focus: ref }, refDs),
        metrics: headlineMetrics(am, om),
        visual: att && att.steps.length > 0 ? { type: "attribution", base: att.base, final: att.final, steps: att.steps, baseLabel: `${other.code} base`, finalLabel: `${ref.code}` } : undefined,
        followUps: [
          { label: "Which scenario performs best?", intent: "best" },
          { label: "Key risks", intent: "risks" },
          { label: "Board summary", intent: "board" },
        ],
      };
    }

    case "hotel": {
      if (!hasHotel) {
        return {
          ...common,
          headline: `${project.name} has no hotel component in its current assumptions.`,
          paragraphs: [`Returns are driven by ${[componentsOf(project).hasResi && `${unitWords(project).one} sales`, project.baseAssumptions.office.nla > 0 && "office leasing", m.terminalValue > 0 && "the exit value"].filter(Boolean).join(", ")}; see the drivers analysis for the most important inputs.`],
          followUps: [{ label: "Main IRR drivers", intent: "drivers" }],
        };
      }
      const hc = r.components.find((c) => c.component === "Hotel")!;
      const occDown = scenarioResult(project, withLevers(focus, { hotelOccupancyPts: -10 })).metrics;
      const adrUp = scenarioResult(project, withLevers(focus, { hotelAdrPct: 10 })).metrics;
      const ha = r.hotelAnnual;
      return {
        ...common,
        headline: `The hotel creates ${sar(hc.revenue + hc.exitValue)} of value (NOI + share of exit) on a ${sar(hc.totalCost)} allocated cost — ${pct(hc.margin, 1)} profit on cost.`,
        paragraphs: [
          `The ${Math.round(m.hotelKeys)}-key hotel ramps from **${pct(ha[0]?.occupancy ?? 0, 0)} to ${pct(ha.at(-1)?.occupancy ?? 0, 0)} occupancy** with RevPAR rising from SAR ${Math.round(ha[0]?.revpar ?? 0)} to SAR ${Math.round(ha.at(-1)?.revpar ?? 0)}. NOI margin improves from ${pct(ha[0]?.margin ?? 0, 0)} to ${pct(ha.at(-1)?.margin ?? 0, 0)} as ramp-up costs fall away.`,
          `Most of its value is realised at **exit** (${sar(hc.exitValue)} at the ${pct(sa.financing.exitCapRate, 2)} cap rate) rather than during the short hold. ${componentsOf(project).hasResi ? "That is why hotel inputs move equity IRR less than residential prices" : "Hotel inputs still matter through the exit value, which capitalises stabilised NOI"}: −10 pts occupancy → ${pct(occDown.equityIrr, 2)} (${pts(occDown.equityIrr - m.equityIrr)}); +10% ADR → ${pct(adrUp.equityIrr, 2)} (${pts(adrUp.equityIrr - m.equityIrr)}).`,
          `Watch item: hotel construction is **SAR ${Math.round(sa.development.hotelCost).toLocaleString()}/sqm** — ${(sa.development.hotelCost / sa.development.resiCost).toFixed(1)}× the residential rate — so the hotel is the component most exposed to cost overruns per sqm.`,
        ],
        metrics: [
          { label: "Hotel revenue (hold)", value: sar(m.hotelRevenue) },
          { label: "Hotel NOI received", value: sar(hc.revenue) },
          { label: "Stabilised RevPAR", value: `SAR ${Math.round(ha.at(-1)?.revpar ?? 0)}` },
          { label: "Exit value share", value: sar(hc.exitValue) },
        ],
        followUps: [
          { label: "Exit value dependence", intent: "exit" },
          { label: "Main IRR drivers", intent: "drivers" },
        ],
      };
    }

    case "financing": {
      const up = scenarioResult(project, withLevers(focus, { interestBps: 200 })).metrics;
      const dn = scenarioResult(project, withLevers(focus, { interestBps: -100 })).metrics;
      const f = sa.financing;
      if (m.peakDebt <= 1) {
        return {
          ...common,
          headline: `${project.name} draws no bank debt in ${scLabel(focus)}, so interest rates do not affect its returns.`,
          paragraphs: [
            `Equity of ${sar(m.equity)} and ${componentsOf(project).hasResi ? "off-plan sales collections" : "operating cash"} cover every cost as it falls due, so the facility is never drawn and loan-to-cost is 0%.`,
            `Debt would only be needed if costs rose or collections slowed: a construction overrun or a sales delay is the funding risk to watch, not the rate.`,
          ],
          metrics: [{ label: "Peak debt", value: sar(m.peakDebt) }, { label: "Loan-to-cost", value: pct(m.loanToCost, 1) }, { label: "Equity", value: sar(m.equity) }],
          followUps: [{ label: "Impact of a 6-month delay", intent: "delay" }, { label: "What if construction costs rise 10%?", intent: "construction", params: { pct: 10 } }],
        };
      }
      return {
        ...common,
        headline: !Number.isFinite(up.equityIrr - m.equityIrr)
          ? `+200 bps${focus.isBase ? "" : ` on Scenario ${focus.code}`} leaves equity IRR at ${irrText(up.equityIrr)}.`
          : `Returns are ${Math.abs(up.equityIrr - m.equityIrr) > 0.015 ? "sensitive" : "relatively insensitive"} to rates: +200 bps${focus.isBase ? "" : ` on Scenario ${focus.code}`} costs ${Math.abs((up.equityIrr - m.equityIrr) * 100).toFixed(2)} pts of equity IRR.`,
        paragraphs: [
          `Debt funds the gap between costs and ${componentsOf(project).hasResi ? "off-plan collections" : "equity"}, peaking at **${sar(m.peakDebt)}** (${pct(m.loanToCost, 1)} loan-to-cost). Interest of ${sar(m.totalInterest)} is largely capitalised during construction at SAIBOR ${pct(f.saibor, 2)} + ${pct(f.margin, 2)}.`,
          `A **+200 bps** shock raises interest by ${dM(up.totalInterest - m.totalInterest).replace("+", "")} and moves equity IRR to ${irrText(up.equityIrr)}; a −100 bps rate cut lifts it to ${irrText(dn.equityIrr)}. ${componentsOf(project).hasResi ? `The exposure is limited because completed-unit sales repay debt quickly through the ${pct(f.sweepPct, 0)} cash sweep.` : `Debt is repaid from operating cash and the exit, so it stays outstanding longer and rates matter more.`}`,
          `The larger funding risk is **quantum, not price**: anything that delays ${componentsOf(project).hasResi ? "sales collections (lower prices, slower absorption, construction delay)" : "completion or stabilised income (a construction delay, a slower lease-up)"} pushes peak debt up. Securing facility headroom of 10–15% above the modelled peak is prudent.`,
        ],
        metrics: [
          { label: "Peak debt", value: sar(m.peakDebt) },
          { label: "Loan-to-cost", value: pct(m.loanToCost, 1) },
          { label: "Interest +200 bps", value: sar(up.totalInterest), delta: dM(up.totalInterest - m.totalInterest), tone: "neg" },
          { label: "Equity IRR +200 bps", value: pct(up.equityIrr, 2), delta: pts(up.equityIrr - m.equityIrr), tone: "neg" },
        ],
        followUps: [
          { label: "Impact of a 6-month delay", intent: "delay" },
          { label: "Key risks", intent: "risks" },
        ],
      };
    }

    case "exit": {
      if (m.terminalValue <= 0) {
        return { ...common, headline: "This project has no income-producing assets to exit.", paragraphs: ["All value comes from unit sales; exit cap rate has no effect."], followUps: [{ label: "Main IRR drivers", intent: "drivers" }] };
      }
      const up = scenarioResult(project, withLevers(focus, { exitCapBps: 50 })).metrics;
      const dn = scenarioResult(project, withLevers(focus, { exitCapBps: -50 })).metrics;
      return {
        ...common,
        headline: `Exit proceeds of ${sar(m.terminalValue)} are ${pct(m.terminalValue / m.totalInflows, 0)} of total inflows; ±50 bps on the cap rate moves equity IRR by ~${(((dn.equityIrr - up.equityIrr) / 2) * 100).toFixed(2)} pts.`,
        paragraphs: [
          `${[hasHotel && "The hotel", project.baseAssumptions.office.nla > 0 && (hasHotel ? "offices" : "The offices")].filter(Boolean).join(" and ")} ${project.baseAssumptions.office.nla > 0 ? "are" : "is"} valued at the end of the hold on forward NOI (${sar(m.exitNoi * (1 + sa.financing.exitNoiGrowth))}) capitalised at **${pct(sa.financing.exitCapRate, 2)}**.`,
          `At +50 bps the exit value falls by ${dM(up.terminalValue - m.terminalValue).replace("-", "").replace("−", "")} and equity IRR to ${pct(up.equityIrr, 2)}; at −50 bps it rises to ${pct(dn.equityIrr, 2)}. Because the exit lands in the final month, it affects IRR less than an equivalent amount of earlier sales cash.`,
        ],
        metrics: [
          { label: "Exit value", value: sar(m.terminalValue) },
          { label: "Cap rate +50 bps", value: sar(up.terminalValue), delta: dM(up.terminalValue - m.terminalValue), tone: "neg" },
          { label: "Cap rate −50 bps", value: sar(dn.terminalValue), delta: dM(dn.terminalValue - m.terminalValue), tone: "pos" },
        ],
        followUps: [
          ...(hasHotel ? [{ label: "Hotel contribution", intent: "hotel" as IntentId }] : []),
          { label: "Main IRR drivers", intent: "drivers" },
        ],
      };
    }

    case "delay": {
      const s = scenarioResult(project, withLevers(focus, { delayMonths: 6 })).metrics;
      const s12 = scenarioResult(project, withLevers(focus, { delayMonths: 12 })).metrics;
      return {
        ...common,
        headline: `${focus.isBase ? "A" : `On top of Scenario ${focus.code}, a`} 6-month construction delay reduces equity IRR to ${pct(s.equityIrr, 2)} (${pts(s.equityIrr - m.equityIrr)}); 12 months → ${pct(s12.equityIrr, 2)}.`,
        paragraphs: [
          `A delay pushes completion, ${[componentsOf(project).hasResi && "completed-unit sales", hasHotel && "hotel opening", project.baseAssumptions.office.nla > 0 && "office leasing", m.terminalValue > 0 && "the exit"].filter(Boolean).join(", ")} later, while land equity is committed on day one. Total interest changes by **${dM(s.totalInterest - m.totalInterest)}** at 6 months (construction spend is spread more thinly while the funding period lengthens) and NPV @ 10% falls by ${dM(s.npv - m.npv).replace("-", "").replace("−", "")}.`,
          `${componentsOf(project).hasResi ? "Milestone-linked off-plan collections also slow down" : "Interest accrues for longer before income starts"}, so the funding peak moves to ${sar(s.peakDebt)}.`,
        ],
        metrics: headlineMetrics(s, m),
        followUps: [
          { label: "Financing sensitivity", intent: "financing" },
          { label: "Key risks", intent: "risks" },
        ],
      };
    }

    case "board": {
      const risks = riskRegister(r, baseResult(project), project, focus).slice(0, 3);
      const rows = tornado(project, focus).slice(0, 2);
      const above = m.equityIrr >= hurdle;
      const ds = drivers(project, focus).items;
      return {
        ...common,
        headline: `${project.name} — ${scLabel(focus)}: ${pct(m.equityIrr, 1)} equity IRR, ${sar(m.npv)} NPV, ${multiple(m.moic)} equity multiple.`,
        paragraphs: [
          `**Investment case.** A ${project.investmentPeriod}-year ${project.type.toLowerCase()} development in ${project.location} with total development cost of **${sar(m.totalDevelopmentCost)}**, funded by ${sar(m.equity)} of equity${m.peakDebt > 1 ? ` and peak bank debt of ${sar(m.peakDebt)} (${pct(m.loanToCost, 0)} LTC)` : " and sales collections, with no bank debt drawn"}.`,
          `**Returns.** Equity IRR of **${pct(m.equityIrr, 2)}** after fees and developer incentive (project IRR ${pct(m.projectIrr, 2)}), ${above ? "above" : "below"} the ${pct(hurdle, 0)} hurdle. Investors receive ${sar(m.distributions)} for net profit of ${sar(m.netProfit)}; payback in month ${isFinite(m.paybackMonth) ? m.paybackMonth : "—"}.${!focus.isBase ? ` Versus the base case: ${pts(m.equityIrr - bm.equityIrr)} IRR, ${dM(m.npv - bm.npv)} NPV.` : ""}`,
          ...(ds.length ? [`**Scenario assumptions.** ${scLabel(focus)} changes ${ds.length} assumption${ds.length > 1 ? "s" : ""} from the base case: ${ds.map((d) => `${d.label} (${pts(d.dIrr)} IRR, ${dM(d.dNpv)} NPV)`).join("; ")}.`] : []),
          `**What drives it.** ${rows.map((x) => `${x.label} (±10% ⇒ ${(x.range * 100).toFixed(1)}-pt IRR range)`).join(" and ")}.`,
          `**Indicative view (simulated).** ${above ? "The scheme clears the return hurdle with headroom; proceed to detailed design subject to the conditions below." : "Returns are below hurdle in this scenario; re-examine pricing, cost plan and phasing before committing capital."}`,
        ],
        bullets: risks.map((x) => `${x.title} — ${x.mitigation}`),
        recommendations: recommend(ctx, ds, ["price", "cost"]),
        metrics: headlineMetrics(m, focus.isBase ? undefined : bm),
        followUps: [
          { label: "Which scenario performs best?", intent: "best" },
          { label: "Key risks", intent: "risks" },
        ],
      };
    }

    default: {
      return {
        ...common,
        headline: `Here is where ${scLabel(focus)} stands: ${pct(m.equityIrr, 2)} equity IRR and ${sar(m.npv)} NPV @ 10%.`,
        paragraphs: [
          `I can answer questions about this project's model — try asking about IRR drivers, a construction cost${componentsOf(project).hasResi ? " or price" : ""} change (e.g. “what if costs rise 15%?”), the best scenario, risks, financing${hasHotel ? ", the hotel" : ""}${m.terminalValue > 0 ? ", the exit" : ""}, a delay, or ask me to explain the difference between two scenarios (e.g. “explain A vs C”).`,
        ],
        metrics: headlineMetrics(m, focus.isBase ? undefined : bm),
        followUps: SUGGESTED.slice(0, 4).map((s) => ({ label: s.label, intent: s.intent, params: s.params })),
      };
    }
  }
}

/** Short auto-generated insight cards for dashboards / overview. */
export function quickInsights(ctx: InsightContext): { title: string; body: string; intent: IntentId; tone: "info" | "warn" | "pos" }[] {
  const { project, focus } = ctx;
  const m = scenarioResult(project, focus).metrics;
  const rows = tornado(project, focus);
  const top = rows[0];
  const be = solveLever(project, focus, "constructionCostPct", project.baseAssumptions.financing.hurdleRate, focus.levers.constructionCostPct, focus.levers.constructionCostPct + 100);
  const out: { title: string; body: string; intent: IntentId; tone: "info" | "warn" | "pos" }[] = [
    {
      title: `${top.label} drive returns`,
      body: `±10% moves equity IRR between ${pct(top.low, 1)} and ${pct(top.high, 1)} — the widest range of any input.`,
      intent: "drivers",
      tone: "info",
    },
    {
      title: be !== null ? `Cost headroom: +${(be - focus.levers.constructionCostPct).toFixed(0)}%` : "Robust to cost overruns",
      body: be !== null ? `Construction costs can rise ~${(be - focus.levers.constructionCostPct).toFixed(0)}% before equity IRR falls to the 12% hurdle.` : "Equity IRR stays above hurdle under any modelled cost overrun.",
      intent: "construction",
      tone: be !== null && be - focus.levers.constructionCostPct < 15 ? "warn" : "pos",
    },
    m.totalSalesRevenue > 1
      ? {
          title: "Back-ended sales exposure",
          body: `${pct(m.postDevRevenue / Math.max(1, m.totalSalesRevenue), 0)} of sales value (${sar(m.postDevRevenue)}) is realised only after completion.`,
          intent: "risks",
          tone: "warn",
        }
      : {
          title: "Exit value dependence",
          body: `${pct(m.terminalValue / Math.max(1, m.totalInflows), 0)} of project inflows (${sar(m.terminalValue)}) come from the exit sale at a ${pct(scenarioAssumptions(project, focus).financing.exitCapRate, 2)} cap rate — each +50 bps on the cap rate cuts that value.`,
          intent: "risks",
          tone: "warn",
        },
  ];
  return out;
}

export function leverSummary(l: Levers, overrides?: Scenario["overrides"]) {
  const a = LEVER_DEFS.filter((d) => l[d.key] !== 0).map((d) => `${d.short} ${formatLever(d, l[d.key])}`);
  const n = countOverrides(overrides);
  if (n) a.push(`${n} assumption edit${n > 1 ? "s" : ""}`);
  return a.length ? a.join(" · ") : "No changes vs base";
}
