import type { ModelResult } from "./engine/types";

const s = (a: number[]) => a.reduce((x, y) => x + y, 0);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface AnnualCf {
  year: number;
  sales: number;
  noi: number;
  exit: number;
  inflows: number;
  land: number;
  construction: number;
  soft: number;
  outflows: number;
  interest: number;
  fees: number;
  /** Inflows less development cost — before interest, fees, equity and debt */
  preFinancing: number;
  /** After interest and bank / fund fees, before equity and debt movements */
  netPre: number;
  equity: number;
  debtDrawn: number;
  debtRepaid: number;
  dividends: number;
  incentive: number;
  /** Investor view (positive = received): distributions before the developer incentive */
  distPre: number;
  /** Investor view: the developer incentive deducted from investors (negative) */
  distIncentive: number;
  /** Investor view: distributions after the developer incentive */
  distPost: number;
  investor: number;
  cash: number;
  debt: number;
  cumInvestor: number;
}

export function annualCashflow(r: ModelResult): AnnualCf[] {
  return r.annual.map((a) => ({
    year: a.year,
    sales: a.netSales,
    noi: a.noi,
    exit: a.terminalValue,
    inflows: a.inflows,
    land: a.land,
    construction: a.constructionHotel + a.constructionOffice + a.constructionResi + a.parking + a.landscaping,
    soft: a.contingency + a.design + a.softCost + a.marketing + a.dmf,
    outflows: a.outflows,
    interest: a.interest,
    fees: a.fundManagement + a.fundStructuring + a.bankFee,
    preFinancing: a.inflows + a.outflows,
    netPre: a.netPreFinancing,
    equity: a.equity,
    debtDrawn: a.debtRaised,
    debtRepaid: a.debtRepaid,
    dividends: a.dividends,
    incentive: a.incentive,
    distPre: -a.dividends,
    distIncentive: a.incentive,
    distPost: -a.dividends + a.incentive,
    investor: a.investorFlows,
    cash: a.cashBalance,
    debt: a.debtBalance,
    cumInvestor: a.cumulativeInvestor,
  }));
}

export interface MonthlyPoint {
  i: number;
  label: string;
  year: number;
  debt: number;
  cum: number;
  inflows: number;
  outflows: number;
  net: number;
}

export function monthlySeries(r: ModelResult): MonthlyPoint[] {
  const M = r.monthly;
  return r.dates.map((d, i) => ({
    i,
    label: i === 0 ? "Close" : `${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`,
    year: d.getUTCFullYear(),
    debt: M.debtBalance[i],
    cum: M.cumulativeInvestor[i],
    inflows: M.inflows[i],
    outflows: M.outflows[i],
    net: M.netPreFinancing[i],
  }));
}

export interface CostLine {
  key: string;
  label: string;
  value: number;
  group: "Land" | "Hard cost" | "Soft cost";
  basis: string;
  cell?: string;
}

const sarM = (v: number) => `SAR ${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;

/**
 * Land row label. Two equity structures exist:
 *  - cash inside the land value (Al Corniche workbook): equity = land; land = land in kind + cash paid to the landowner.
 *  - cash on top of the land (illustrative / new projects): equity = land in kind + cash, the cash funds development.
 * `equity` is the model's total equity; when it equals the land value the cash is part of the land.
 */
export function landEquityLabel(land: number, cashEquity: number, equity = land) {
  const cash = Math.max(0, cashEquity);
  if (cash <= 0.5) return "Land value (contributed as equity in kind)";
  if (cashInsideLand(land, cash, equity)) return `Land — equity: ${sarM(land - Math.min(cash, land))} land in kind + ${sarM(Math.min(cash, land))} cash`;
  return `Land — ${sarM(land)} contributed in kind as equity (plus ${sarM(cash)} cash equity)`;
}

export function cashInsideLand(land: number, cashEquity: number, equity: number) {
  return Math.abs(equity - land) < Math.max(1, Math.abs(equity - land - cashEquity));
}

export function costBuildUp(r: ModelResult, gfa: number, cashEquity = 0): CostLine[] {
  const M = r.monthly;
  const v = (k: keyof typeof M) => -s(M[k]);
  const rows: CostLine[] = [
    {
      key: "land",
      label: landEquityLabel(v("land"), cashEquity, s(M.equity)),
      value: v("land"),
      group: "Land",
      basis:
        cashEquity <= 0.5
          ? "SAR/sqm × land area"
          : cashInsideLand(v("land"), cashEquity, s(M.equity))
            ? "SAR/sqm × land area · the cash equity is paid to the landowner for the balance of the land"
            : "SAR/sqm × land area · the cash equity is separate and funds development costs",
      cell: "F172",
    },
    { key: "resi", label: "Residential construction", value: v("constructionResi"), group: "Hard cost", basis: "SAR/sqm × residential BUA", cell: "F183" },
    { key: "hotel", label: "Hotel construction", value: v("constructionHotel"), group: "Hard cost", basis: "SAR/sqm × hotel BUA", cell: "F177" },
    { key: "office", label: "Office construction", value: v("constructionOffice"), group: "Hard cost", basis: "SAR/sqm × office BUA", cell: "F182" },
    { key: "parking", label: "Parking (podium, surface, basement)", value: v("parking"), group: "Hard cost", basis: "SAR/sqm × parking area", cell: "F192:F194" },
    { key: "landscaping", label: "Landscaping & open areas", value: v("landscaping"), group: "Hard cost", basis: "SAR/sqm × open area", cell: "F176" },
    { key: "contingency", label: "Contingency", value: v("contingency"), group: "Soft cost", basis: "% of hard cost", cell: "F197" },
    { key: "design", label: "Design & approvals", value: v("design"), group: "Soft cost", basis: "% of hard cost", cell: "F200" },
    { key: "soft", label: "Other soft costs", value: v("softCost"), group: "Soft cost", basis: "% of hard cost", cell: "F202" },
    { key: "marketing", label: "Marketing", value: v("marketing"), group: "Soft cost", basis: "% of hard cost", cell: "F203" },
    { key: "dmf", label: "Development management fee", value: v("dmf"), group: "Soft cost", basis: "% of hard cost", cell: "F210" },
  ];
  void gfa;
  return rows.filter((x) => Math.abs(x.value) > 1);
}

export function costPhasing(r: ModelResult) {
  return r.annual.map((a) => ({
    year: a.year,
    land: -a.land,
    construction: -(a.constructionHotel + a.constructionOffice + a.constructionResi + a.parking + a.landscaping),
    soft: -(a.contingency + a.design + a.softCost + a.marketing + a.dmf),
  }));
}

export function revenueByYear(r: ModelResult) {
  return r.annual.map((a) => ({
    year: a.year,
    offPlan: a.offPlanCollections + a.escrowRelease,
    postDev: a.postDevSales,
    hotel: a.hotelNoi + a.hotelGrace,
    office: a.officeNet,
    exit: a.terminalValue,
  }));
}
