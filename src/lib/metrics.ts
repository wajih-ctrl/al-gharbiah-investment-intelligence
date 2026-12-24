import type { ModelMetrics } from "./engine/types";
import { multiple, num, pct, sar } from "./format";

export type MetricFormat = "pct" | "sarM" | "x" | "month" | "num" | "ratio" | "years";
export type MetricKey = keyof ModelMetrics;

export interface MetricDef {
  key: MetricKey;
  label: string;
  short?: string;
  format: MetricFormat;
  /** true when higher is better */
  up: boolean;
  help: string;
  cell?: string;
}

export const METRICS: Record<string, MetricDef> = {
  equityIrr: { key: "equityIrr", label: "Equity IRR", short: "Equity IRR", format: "pct", up: true, help: "Investor IRR after fund fees and developer incentive (XIRR on monthly flows).", cell: "C615" },
  equityIrrPreIncentive: { key: "equityIrrPreIncentive", label: "Equity IRR (pre-incentive)", format: "pct", up: true, help: "Investor IRR before the developer incentive.", cell: "C616" },
  equityIrrPreFees: { key: "equityIrrPreFees", label: "Equity IRR (pre-fees)", format: "pct", up: true, help: "Investor IRR before fund fees and incentive.", cell: "C614" },
  projectIrr: { key: "projectIrr", label: "Project IRR", short: "Project IRR", format: "pct", up: true, help: "Unlevered IRR of project cash flows before financing.", cell: "C617" },
  projectIrrPostIncentive: { key: "projectIrrPostIncentive", label: "Project IRR (post-incentive)", format: "pct", up: true, help: "Unlevered IRR after the developer incentive.", cell: "C618" },
  npv: { key: "npv", label: "NPV @ 10%", short: "NPV", format: "sarM", up: true, help: "Net present value of investor flows at the 10% discount rate.", cell: "C621" },
  profitabilityIndex: { key: "profitabilityIndex", label: "Profitability index", format: "ratio", up: true, help: "PV of distributions ÷ PV of equity invested.", cell: "C623" },
  moic: { key: "moic", label: "Equity multiple (MoIC)", short: "MoIC", format: "x", up: true, help: "Total distributions ÷ equity invested.", cell: "C625" },
  annualizedRoe: { key: "annualizedRoe", label: "Annualised ROE", format: "pct", up: true, help: "Compound annual return on equity over the investment period.", cell: "C624" },
  roi: { key: "roi", label: "Return on investment (ROI)", short: "ROI", format: "pct", up: true, help: "Net profit to investors divided by equity invested (land + cash). Calculated from the validated cash flows; not a workbook cell." },
  netProfit: { key: "netProfit", label: "Net profit to investors", short: "Net profit", format: "sarM", up: true, help: "Distributions less equity invested.", cell: "C611" },
  distributions: { key: "distributions", label: "Distributions after incentive", format: "sarM", up: true, help: "Cash returned to investors after the developer incentive is paid (dividends + final distribution − incentive). Before the incentive, investors would receive this plus the developer incentive.", cell: "C610" },
  paybackMonth: { key: "paybackMonth", label: "Payback", short: "Payback", format: "month", up: false, help: "Month in which cumulative investor cash flow turns positive.", cell: "C619" },
  totalDevelopmentCost: { key: "totalDevelopmentCost", label: "Total development cost", short: "Dev. cost", format: "sarM", up: false, help: "Land, hard costs, soft costs and DMF.", cell: "F211" },
  hardCost: { key: "hardCost", label: "Hard construction cost", format: "sarM", up: false, help: "Buildings, parking and landscaping." },
  totalSalesRevenue: { key: "totalSalesRevenue", label: "Residential sales value", format: "sarM", up: true, help: "Off-plan + post-completion gross sales value." },
  netSalesCollections: { key: "netSalesCollections", label: "Net sales collections", format: "sarM", up: true, help: "Sales cash after commission and escrow fees.", cell: "C511" },
  totalNoi: { key: "totalNoi", label: "Operating NOI received (hold)", format: "sarM", up: true, help: "Hotel NOI after the opening grace period plus office NOI, received during the hold.", cell: "C513" },
  terminalValue: { key: "terminalValue", label: "Exit value", format: "sarM", up: true, help: "Forward NOI ÷ exit cap rate at the end of the hold.", cell: "C514" },
  totalInflows: { key: "totalInflows", label: "Total project inflows", format: "sarM", up: true, help: "Sales, operating income and exit proceeds.", cell: "C516" },
  peakDebt: { key: "peakDebt", label: "Peak debt", short: "Peak debt", format: "sarM", up: false, help: "Maximum senior debt balance.", cell: "C589" },
  totalInterest: { key: "totalInterest", label: "Interest cost", format: "sarM", up: false, help: "Total interest, largely capitalised during construction.", cell: "C577" },
  loanToCost: { key: "loanToCost", label: "Loan-to-cost", short: "LTC", format: "pct", up: false, help: "Peak debt ÷ total uses.", cell: "L449" },
  equity: { key: "equity", label: "Equity invested", format: "sarM", up: false, help: "Total equity contributed. For Al Corniche it equals the land value: SAR 255.3M land contributed in kind by the landowner + SAR 100M cash equity (paid to the landowner for the balance of the land). For illustrative and new projects it is the land contributed in kind plus the cash equity." },
  incentive: { key: "incentive", label: "Developer incentive", format: "sarM", up: false, help: "20% of value created above the 12% hurdle.", cell: "C598" },
  devMargin: { key: "devMargin", label: "Profit on cost", format: "pct", up: true, help: "Return on cost: (total inflows − total development cost) ÷ total development cost. Not a margin on revenue." },
};

export const HEADLINE: MetricKey[] = ["equityIrr", "projectIrr", "npv", "moic", "peakDebt", "paybackMonth"];

export const COMPARE_ROWS: { group: string; keys: MetricKey[] }[] = [
  { group: "Returns", keys: ["equityIrr", "equityIrrPreIncentive", "projectIrr", "npv", "moic", "profitabilityIndex", "roi", "annualizedRoe", "paybackMonth"] },
  { group: "Value", keys: ["totalInflows", "totalSalesRevenue", "netSalesCollections", "totalNoi", "terminalValue", "netProfit", "distributions"] },
  { group: "Cost & funding", keys: ["totalDevelopmentCost", "hardCost", "peakDebt", "loanToCost", "totalInterest", "incentive"] },
];

/** Text for a metric with no value: payback never reached, or no IRR because equity is not recovered. */
export function emptyMetric(f: MetricFormat) {
  return f === "month" ? "Not repaid" : f === "pct" ? "n/m" : "—";
}

export function fmtMetric(v: number, f: MetricFormat, d?: number): string {
  if (!isFinite(v)) return emptyMetric(f);
  switch (f) {
    case "pct":
      return pct(v, d ?? 2);
    case "sarM":
      return sar(v, { unit: "M", d: d ?? 1 });
    case "x":
      return multiple(v, d ?? 2);
    case "ratio":
      return num(v, d ?? 2);
    case "month":
      return `Month ${Math.round(v)}`;
    case "years":
      return `${num(v, 1)} yrs`;
    default:
      return num(v, d ?? 0);
  }
}

/** Absolute delta label for a metric */
export function fmtDelta(dv: number, f: MetricFormat): string {
  if (!isFinite(dv)) return "—";
  const s = dv > 0 ? "+" : dv < 0 ? "−" : "±";
  const a = Math.abs(dv);
  switch (f) {
    case "pct":
      return `${s}${(a * 100).toFixed(2)} pts`;
    case "sarM":
      return `${s}${(a / 1e6).toFixed(1)} M`;
    case "x":
      return `${s}${a.toFixed(2)}x`;
    case "ratio":
      return `${s}${a.toFixed(2)}`;
    case "month":
      return `${s}${Math.round(a)} mo`;
    default:
      return `${s}${num(a, 0)}`;
  }
}

export function tone(dv: number, up: boolean, eps = 1e-9): "pos" | "neg" | "flat" {
  if (!isFinite(dv) || Math.abs(dv) < eps) return "flat";
  return (dv > 0) === up ? "pos" : "neg";
}
