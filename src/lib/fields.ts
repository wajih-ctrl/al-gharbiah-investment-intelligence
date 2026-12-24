import type { Assumptions, AssumptionGroup, ModelMetrics } from "./engine/types";

export type FieldFormat = "pct" | "sar" | "sarM" | "num" | "sqm" | "months" | "sarsqm" | "keys" | "units";

export interface FieldDef {
  group: AssumptionGroup;
  key: string;
  label: string;
  section: string;
  format: FieldFormat;
  step: number;
  min: number;
  max: number;
  /** Workbook cell reference, e.g. "E177" */
  cell?: string;
  help?: string;
  /** Visible only for the validated Al Corniche engine */
  cornicheOnly?: boolean;
}

export interface OutputDef {
  group: AssumptionGroup;
  label: string;
  metric: keyof ModelMetrics;
  format: "sarM" | "pct" | "num" | "x" | "months";
}

export const GROUPS: { id: AssumptionGroup; label: string; blurb: string; icon: string }[] = [
  { id: "development", label: "Development", blurb: "Land, areas, construction & soft costs, programme", icon: "building" },
  { id: "residential", label: "Residential", blurb: "403 apartments — off-plan & post-completion sales", icon: "home" },
  { id: "hotel", label: "Hotel", blurb: "120 keys — occupancy, ADR, operating costs", icon: "hotel" },
  { id: "office", label: "Office", blurb: "Leasable area, rents, occupancy, escalation", icon: "briefcase" },
  { id: "financing", label: "Financing", blurb: "Equity, debt, interest, fees, exit & incentive", icon: "landmark" },
];

export const FIELDS: FieldDef[] = [
  // Development
  { group: "development", key: "landArea", label: "Gross land area", section: "Land", format: "sqm", step: 100, min: 5000, max: 60000, cell: "E20" },
  { group: "development", key: "landRate", label: "Land value", section: "Land", format: "sarsqm", step: 250, min: 5000, max: 40000, cell: "E172", help: "Contributed as land equity (in-kind + cash payout to landowner)." },
  { group: "development", key: "gfa", label: "Built-up area (GFA)", section: "Areas", format: "sqm", step: 500, min: 40000, max: 200000, cell: "E25", help: "FAR 5.0x on 20,300 sqm. Residential receives the residual BUA after hotel (10%) and offices (6%)." },
  { group: "development", key: "hotelCost", label: "Hotel construction", section: "Construction cost", format: "sarsqm", step: 250, min: 5000, max: 30000, cell: "E177", help: "SAR 180M over 10,150 sqm BUA (≈ SAR 1.5M per key)." },
  { group: "development", key: "resiCost", label: "Residential construction", section: "Construction cost", format: "sarsqm", step: 100, min: 2500, max: 10000, cell: "E183" },
  { group: "development", key: "officeCost", label: "Office construction", section: "Construction cost", format: "sarsqm", step: 100, min: 2000, max: 9000, cell: "E182" },
  { group: "development", key: "basementRate", label: "Basement parking", section: "Infrastructure & parking", format: "sarsqm", step: 100, min: 1000, max: 6000, cell: "E194" },
  { group: "development", key: "podiumRate", label: "Podium parking", section: "Infrastructure & parking", format: "sarsqm", step: 100, min: 500, max: 4000, cell: "E192" },
  { group: "development", key: "landscapingRate", label: "Landscaping & open area", section: "Infrastructure & parking", format: "sarsqm", step: 50, min: 200, max: 2000, cell: "E176" },
  { group: "development", key: "contingencyPct", label: "Contingency", section: "Soft costs (% of hard cost)", format: "pct", step: 0.005, min: 0, max: 0.15, cell: "E197" },
  { group: "development", key: "designPct", label: "Design & approvals", section: "Soft costs (% of hard cost)", format: "pct", step: 0.005, min: 0, max: 0.12, cell: "E200" },
  { group: "development", key: "softPct", label: "Other soft costs", section: "Soft costs (% of hard cost)", format: "pct", step: 0.005, min: 0, max: 0.15, cell: "E202" },
  { group: "development", key: "marketingPct", label: "Marketing", section: "Soft costs (% of hard cost)", format: "pct", step: 0.005, min: 0, max: 0.1, cell: "E203" },
  { group: "development", key: "dmfPct", label: "Development management fee", section: "Soft costs (% of hard cost)", format: "pct", step: 0.005, min: 0, max: 0.15, cell: "E210" },
  { group: "development", key: "constructionDuration", label: "Construction period", section: "Programme", format: "months", step: 1, min: 24, max: 60, cell: "F126", help: "Starts January 2028 after a 12-month design & approvals phase." },
  { group: "development", key: "operationsDuration", label: "Hold period after completion", section: "Programme", format: "months", step: 6, min: 12, max: 60, cell: "F152" },

  // Residential
  { group: "residential", key: "efficiency", label: "Saleable efficiency", section: "Product", format: "pct", step: 0.01, min: 0.7, max: 0.95, cell: "G38" },
  { group: "residential", key: "unitSize", label: "Average apartment size", section: "Product", format: "sqm", step: 5, min: 80, max: 400, cell: "G40", help: "72,471 sqm saleable ÷ 180 sqm = 403 apartments." },
  { group: "residential", key: "offPlanShare", label: "Units sold off-plan", section: "Sales strategy", format: "pct", step: 0.05, min: 0, max: 1, cell: "E311", help: "Sold 2028–2030 in equal thirds; collections follow 5% construction milestones." },
  { group: "residential", key: "offPlanPrice", label: "Off-plan price (2028)", section: "Pricing", format: "sarsqm", step: 250, min: 8000, max: 40000, cell: "E326" },
  { group: "residential", key: "offPlanEscY2", label: "Off-plan escalation 2029", section: "Pricing", format: "pct", step: 0.01, min: -0.1, max: 0.2, cell: "F325" },
  { group: "residential", key: "offPlanEscY3", label: "Off-plan escalation 2030", section: "Pricing", format: "pct", step: 0.01, min: -0.1, max: 0.2, cell: "G325" },
  { group: "residential", key: "postDevPremium", label: "Completed-unit premium", section: "Pricing", format: "pct", step: 0.005, min: -0.1, max: 0.4, cell: "E365", help: "Uplift of the 2031 completed-unit price over the final off-plan price." },
  { group: "residential", key: "postDevEscalation", label: "Post-completion escalation", section: "Pricing", format: "pct", step: 0.01, min: -0.1, max: 0.2, cell: "F365" },
  { group: "residential", key: "postDevYear1Share", label: "Completed units sold in year 1", section: "Sales strategy", format: "pct", step: 0.05, min: 0, max: 1, cell: "E363", cornicheOnly: true },
  { group: "residential", key: "commissionPct", label: "Sales commission", section: "Selling costs", format: "pct", step: 0.0025, min: 0, max: 0.06, cell: "E225" },
  { group: "residential", key: "escrowRetentionPct", label: "Escrow retention (released after DLP)", section: "Selling costs", format: "pct", step: 0.01, min: 0, max: 0.2, cell: "E318", cornicheOnly: true },

  // Hotel
  { group: "hotel", key: "keys", label: "Hotel keys", section: "Inventory", format: "keys", step: 1, min: 40, max: 400, cell: "E41" },
  { group: "hotel", key: "adr", label: "Average daily rate (2031)", section: "Rate & occupancy", format: "sar", step: 25, min: 400, max: 4000, cell: "E246" },
  { group: "hotel", key: "adrEscalation", label: "ADR escalation p.a.", section: "Rate & occupancy", format: "pct", step: 0.005, min: 0, max: 0.1, cell: "F246" },
  { group: "hotel", key: "occupancyY1", label: "Occupancy — year 1", section: "Rate & occupancy", format: "pct", step: 0.01, min: 0.2, max: 0.95, cell: "E298" },
  { group: "hotel", key: "occupancyY2", label: "Occupancy — year 2", section: "Rate & occupancy", format: "pct", step: 0.01, min: 0.2, max: 0.95, cell: "F298" },
  { group: "hotel", key: "occupancyY3", label: "Occupancy — year 3+", section: "Rate & occupancy", format: "pct", step: 0.01, min: 0.2, max: 0.95, cell: "G298" },
  { group: "hotel", key: "otherRevenuePct", label: "Other departments revenue", section: "Revenue mix", format: "pct", step: 0.01, min: 0, max: 1, cell: "Hospitality!E34", help: "As % of rooms revenue." },
  { group: "hotel", key: "roomsCostPct", label: "Rooms departmental cost", section: "Operating expenses", format: "pct", step: 0.01, min: 0.1, max: 0.7, cell: "Hospitality!E41" },
  { group: "hotel", key: "otherCostPct", label: "Other departments cost", section: "Operating expenses", format: "pct", step: 0.01, min: 0.1, max: 0.9, cell: "Hospitality!E44" },
  { group: "hotel", key: "undistributedPct", label: "Undistributed opex", section: "Operating expenses", format: "pct", step: 0.005, min: 0, max: 0.3, cell: "Hospitality!E49:E53", help: "A&G 3.33%, IT 0.5%, S&M 1.5%, POM 1%, energy 1% of total revenue." },
  { group: "hotel", key: "managementFeePct", label: "Operator management fee", section: "Operating expenses", format: "pct", step: 0.005, min: 0, max: 0.08, cell: "Hospitality!E56" },
  { group: "hotel", key: "rampUpY1", label: "Ramp-up cost — year 1", section: "Operating expenses", format: "pct", step: 0.005, min: 0, max: 0.2, cell: "Hospitality!E54", cornicheOnly: true },
  { group: "hotel", key: "gracePeriodMonths", label: "Opening grace period", section: "Operating expenses", format: "months", step: 1, min: 0, max: 12, cell: "F162", cornicheOnly: true, help: "Hotel NOI excluded during the first months of operation." },

  // Office
  { group: "office", key: "nla", label: "Net leasable area", section: "Space", format: "sqm", step: 50, min: 1000, max: 30000, cell: "F39", help: "6,090 sqm BUA at 86% efficiency." },
  { group: "office", key: "rent", label: "Rental rate", section: "Rent", format: "sarsqm", step: 50, min: 800, max: 5000, cell: "E244", help: "SAR per sqm per year." },
  { group: "office", key: "escalation", label: "Annual escalation", section: "Rent", format: "pct", step: 0.005, min: 0, max: 0.08, cell: "F244" },
  { group: "office", key: "occupancyY1", label: "Occupancy — year 1", section: "Occupancy", format: "pct", step: 0.01, min: 0.4, max: 1, cell: "E296" },
  { group: "office", key: "occupancyY2", label: "Occupancy — year 2", section: "Occupancy", format: "pct", step: 0.01, min: 0.4, max: 1, cell: "F296" },
  { group: "office", key: "occupancyY3", label: "Occupancy — year 3+", section: "Occupancy", format: "pct", step: 0.01, min: 0.4, max: 1, cell: "G296" },
  { group: "office", key: "fmPct", label: "Facility management (recovery / cost)", section: "Operating costs", format: "pct", step: 0.01, min: 0, max: 0.4, cell: "E222", cornicheOnly: true },
  { group: "office", key: "pmfPct", label: "Property management fee", section: "Operating costs", format: "pct", step: 0.005, min: 0, max: 0.1, cell: "E221" },

  // Financing
  { group: "financing", key: "alGharbiahEquity", label: "Al Gharbiah cash equity", section: "Equity", format: "sarM", step: 5_000_000, min: 0, max: 400_000_000, cell: "F440", help: "Cash equity used for the SAR 100M payout to the landowner; the landowner's remaining land is contributed in kind." },
  { group: "financing", key: "otherInvestorEquity", label: "Co-investor cash equity", section: "Equity", format: "sarM", step: 5_000_000, min: 0, max: 400_000_000, cell: "F441" },
  { group: "financing", key: "saibor", label: "SAIBOR", section: "Debt", format: "pct", step: 0.0025, min: 0, max: 0.12, cell: "E459" },
  { group: "financing", key: "margin", label: "Bank margin", section: "Debt", format: "pct", step: 0.0025, min: 0, max: 0.08, cell: "E460" },
  { group: "financing", key: "bankFeePct", label: "Loan structuring fee", section: "Debt", format: "pct", step: 0.0025, min: 0, max: 0.03, cell: "E461" },
  { group: "financing", key: "sweepPct", label: "Cash sweep to debt", section: "Debt", format: "pct", step: 0.05, min: 0.3, max: 1, cell: "E463", help: "Share of post-completion free cash used to repay debt; the rest is distributed." },
  { group: "financing", key: "fundManagementPct", label: "Fund management fee p.a.", section: "Fund costs", format: "pct", step: 0.0025, min: 0, max: 0.03, cell: "E455" },
  { group: "financing", key: "fundStructuringPct", label: "Fund structuring fee", section: "Fund costs", format: "pct", step: 0.0025, min: 0, max: 0.03, cell: "E454" },
  { group: "financing", key: "exitCapRate", label: "Exit cap rate", section: "Exit & returns", format: "pct", step: 0.0025, min: 0.04, max: 0.12, cell: "E471" },
  { group: "financing", key: "exitNoiGrowth", label: "Forward NOI growth at exit", section: "Exit & returns", format: "pct", step: 0.005, min: 0, max: 0.06, cell: "E472" },
  { group: "financing", key: "hurdleRate", label: "Incentive hurdle IRR", section: "Exit & returns", format: "pct", step: 0.005, min: 0.06, max: 0.2, cell: "F481" },
  { group: "financing", key: "developerShare", label: "Developer incentive share", section: "Exit & returns", format: "pct", step: 0.05, min: 0, max: 0.5, cell: "H481" },
  { group: "financing", key: "discountRate", label: "NPV discount rate", section: "Exit & returns", format: "pct", step: 0.005, min: 0.05, max: 0.2, cell: "B621" },
];

export const OUTPUTS: OutputDef[] = [
  { group: "development", label: "Land value (= total equity)", metric: "landCost", format: "sarM" },
  { group: "development", label: "Hard cost", metric: "hardCost", format: "sarM" },
  { group: "development", label: "Total development cost", metric: "totalDevelopmentCost", format: "sarM" },
  { group: "residential", label: "Apartments", metric: "units", format: "num" },
  { group: "residential", label: "Off-plan revenue", metric: "offPlanRevenue", format: "sarM" },
  { group: "residential", label: "Post-completion revenue", metric: "postDevRevenue", format: "sarM" },
  { group: "hotel", label: "Hotel revenue (hold)", metric: "hotelRevenue", format: "sarM" },
  { group: "hotel", label: "Hotel NOI 2031–33 (before grace)", metric: "hotelNoi", format: "sarM" },
  { group: "hotel", label: "Opening grace excluded", metric: "hotelGraceExcluded", format: "sarM" },
  { group: "hotel", label: "Exit value (all assets)", metric: "terminalValue", format: "sarM" },
  { group: "office", label: "Lease revenue after vacancy (hold)", metric: "officeRevenue", format: "sarM" },
  { group: "office", label: "Office NOI (hold)", metric: "officeNoi", format: "sarM" },
  { group: "office", label: "Exit NOI (annualised)", metric: "exitNoi", format: "sarM" },
  { group: "financing", label: "Equity", metric: "equity", format: "sarM" },
  { group: "financing", label: "Peak debt", metric: "peakDebt", format: "sarM" },
  { group: "financing", label: "Interest cost", metric: "totalInterest", format: "sarM" },
];

export function getValue(a: Assumptions, f: { group: AssumptionGroup; key: string }): number {
  return (a[f.group] as unknown as Record<string, number>)[f.key];
}

export const FIELD_INDEX = Object.fromEntries(FIELDS.map((f) => [`${f.group}.${f.key}`, f]));
