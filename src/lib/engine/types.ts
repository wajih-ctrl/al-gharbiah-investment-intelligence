/** All monetary values are SAR. Percentages are decimals (0.05 = 5%). */

export interface DevelopmentAssumptions {
  /** Gross land area, sqm */
  landArea: number;
  /** Land value, SAR per sqm of gross land area */
  landRate: number;
  /** Gross floor area / built-up area, sqm */
  gfa: number;
  /** Share of BUA allocated to the hotel */
  hotelShare: number;
  /** Share of BUA allocated to offices */
  officeShare: number;
  /** Construction cost SAR/sqm BUA */
  hotelCost: number;
  officeCost: number;
  resiCost: number;
  /** Landscaping: SAR/sqm and landscaped open area */
  landscapingRate: number;
  landscapingArea: number;
  /** Parking construction: SAR/sqm and areas */
  podiumRate: number;
  podiumArea: number;
  surfaceRate: number;
  surfaceArea: number;
  basementRate: number;
  basementArea: number;
  /** Soft costs as % of hard cost */
  contingencyPct: number;
  designPct: number;
  softPct: number;
  marketingPct: number;
  /** Development management fee, % of hard cost */
  dmfPct: number;
  /** Timeline (months from model start; month 1 = Jan 2027) */
  designDuration: number;
  constructionStart: number;
  constructionDuration: number;
  landscapingDuration: number;
  /** Months of operations modelled after completion (hold period before exit) */
  operationsDuration: number;
  /** Defect liability period, months */
  dlpMonths: number;
}

export interface ResidentialAssumptions {
  efficiency: number;
  unitSize: number;
  offPlanShare: number;
  /** Off-plan sales price in first sales year, SAR/sqm */
  offPlanPrice: number;
  offPlanEscY2: number;
  offPlanEscY3: number;
  /** Uplift of first post-development price vs final off-plan price */
  postDevPremium: number;
  postDevEscalation: number;
  /** Share of post-development units sold in the first post-completion year */
  postDevYear1Share: number;
  commissionPct: number;
  escrowRetentionPct: number;
  escrowFeePct: number;
}

export interface HotelAssumptions {
  keys: number;
  adr: number;
  adrEscalation: number;
  occupancyY1: number;
  occupancyY2: number;
  occupancyY3: number;
  /** Other operated departments revenue, % of rooms revenue */
  otherRevenuePct: number;
  roomsCostPct: number;
  otherCostPct: number;
  /** Undistributed opex (A&G, IT, S&M, POM, energy), % of total revenue */
  undistributedPct: number;
  managementFeePct: number;
  rampUpY1: number;
  rampUpY2: number;
  rampUpY3: number;
  gracePeriodMonths: number;
}

export interface OfficeAssumptions {
  nla: number;
  /** SAR per sqm per year */
  rent: number;
  escalation: number;
  occupancyY1: number;
  occupancyY2: number;
  occupancyY3: number;
  fmPct: number;
  pmfPct: number;
  preOpeningMonths: number;
}

export interface FinancingAssumptions {
  /** Cash equity paid by Al Gharbiah */
  alGharbiahEquity: number;
  /** Cash equity paid by the co-investor */
  otherInvestorEquity: number;
  saibor: number;
  margin: number;
  bankFeePct: number;
  /** Share of available cash swept to debt repayment post-completion */
  sweepPct: number;
  offPlanUsablePct: number;
  minCashBalance: number;
  fundStructuringPct: number;
  fundManagementPct: number;
  exitCapRate: number;
  exitNoiGrowth: number;
  hurdleRate: number;
  developerShare: number;
  discountRate: number;
}

export interface Assumptions {
  development: DevelopmentAssumptions;
  residential: ResidentialAssumptions;
  hotel: HotelAssumptions;
  office: OfficeAssumptions;
  financing: FinancingAssumptions;
}

export type AssumptionGroup = keyof Assumptions;

export interface MonthlySeries {
  // Inflows
  offPlanCollections: number[];
  escrowRelease: number[];
  escrowFees: number[];
  postDevSales: number[];
  commissions: number[];
  netSales: number[];
  officeGross: number[];
  officeRevenue: number[];
  fmRevenue: number[];
  fmCost: number[];
  pmf: number[];
  officeNet: number[];
  hotelRevenue: number[];
  hotelRoomsRevenue: number[];
  hotelNoi: number[];
  hotelGrace: number[];
  noi: number[];
  terminalValue: number[];
  inflows: number[];
  // Outflows (negative)
  land: number[];
  landscaping: number[];
  constructionHotel: number[];
  constructionOffice: number[];
  constructionResi: number[];
  parking: number[];
  contingency: number[];
  design: number[];
  softCost: number[];
  marketing: number[];
  dmf: number[];
  outflows: number[];
  opsCashFlow: number[];
  // Financing
  interest: number[];
  fundManagement: number[];
  fundStructuring: number[];
  bankFee: number[];
  netPreFinancing: number[];
  equity: number[];
  debtRaised: number[];
  debtRepaid: number[];
  dividends: number[];
  cashBalance: number[];
  debtBalance: number[];
  incentive: number[];
  investorFlows: number[];
  cumulativeInvestor: number[];
  constructionProgress: number[];
}

export interface AnnualRow {
  year: number;
  [key: string]: number;
}

export interface ModelMetrics {
  // Development
  landCost: number;
  hardCost: number;
  constructionCost: number;
  parkingCost: number;
  softCosts: number;
  dmf: number;
  totalDevelopmentCost: number;
  // Revenue
  offPlanRevenue: number;
  postDevRevenue: number;
  totalSalesRevenue: number;
  netSalesCollections: number;
  officeRevenue: number;
  hotelRevenue: number;
  /** Hotel NOI over the hold, before the opening grace period */
  hotelNoi: number;
  /** Hotel NOI excluded during the opening grace period (positive number) */
  hotelGraceExcluded: number;
  /** Office net operating income (rent after vacancy + FM recovery − FM cost − PMF) */
  officeNoi: number;
  /** NOI received during the hold = hotel NOI − grace + office NOI */
  totalNoi: number;
  exitNoi: number;
  terminalValue: number;
  totalInflows: number;
  /** Total project revenue = gross sales + lease revenue + hotel revenue + exit value */
  totalRevenue: number;
  grossProfit: number;
  // Financing
  equity: number;
  peakDebt: number;
  totalInterest: number;
  bankFee: number;
  fundFees: number;
  loanToCost: number;
  totalUses: number;
  incentive: number;
  // Returns
  equityIrr: number;
  equityIrrPreIncentive: number;
  equityIrrPreFees: number;
  projectIrr: number;
  projectIrrPostIncentive: number;
  npv: number;
  profitabilityIndex: number;
  annualizedRoe: number;
  /** Return on investment = net profit to investors / equity invested */
  roi: number;
  moic: number;
  netProfit: number;
  distributions: number;
  paybackMonth: number;
  paybackYears: number;
  peakFunding: number;
  // Units
  units: number;
  offPlanUnits: number;
  postDevUnits: number;
  saleableArea: number;
  avgSalePrice: number;
  hotelKeys: number;
  officeNla: number;
  devMargin: number;
}

export interface ComponentBreakdown {
  component: "Residential" | "Hotel" | "Offices";
  bua: number;
  land: number;
  construction: number;
  parking: number;
  soft: number;
  dmf: number;
  totalCost: number;
  revenue: number;
  exitValue: number;
  profit: number;
  margin: number;
}

export interface ModelResult {
  months: number;
  dates: Date[];
  monthly: MonthlySeries;
  annual: AnnualRow[];
  metrics: ModelMetrics;
  components: ComponentBreakdown[];
  hotelAnnual: { year: number; occupancy: number; adr: number; revpar: number; rooms: number; other: number; revenue: number; costs: number; noi: number; margin: number }[];
}
