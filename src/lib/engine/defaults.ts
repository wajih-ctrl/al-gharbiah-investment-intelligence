import type { Assumptions } from "./types";

/**
 * Base-case assumptions transcribed from
 * "Al Corniche Project_20261218.xlsm" — sheet "Al Corniche Project" and "Hospitality".
 * Cell references are kept beside each value for auditability.
 */
export const AL_CORNICHE_BASE: Assumptions = {
  development: {
    landArea: 20300, // E20
    landRate: 17500, // E172
    gfa: 101500, // E25
    hotelShare: 0.1, // E36
    officeShare: 0.06, // F36
    hotelCost: 17733.990147783257, // E177
    officeCost: 3500, // E182
    resiCost: 5000, // E183
    landscapingRate: 800, // E176
    landscapingArea: 4263, // E49
    podiumRate: 1800, // E192
    podiumArea: 6370.000000000003, // E116
    surfaceRate: 400, // E193
    surfaceArea: 9947, // E114
    basementRate: 3200, // E194
    basementArea: 19876.01224406454, // E115
    contingencyPct: 0.05, // E197
    designPct: 0.05, // E200
    softPct: 0.07, // E202
    marketingPct: 0.03, // E203
    dmfPct: 0.1, // E210
    designDuration: 12, // F124
    constructionStart: 13, // E126
    constructionDuration: 36, // F126
    landscapingDuration: 6, // F134
    operationsDuration: 36, // F148 / F152
    dlpMonths: 12, // F137
  },
  residential: {
    efficiency: 0.85, // G38
    unitSize: 180, // G40
    offPlanShare: 0.4, // E311
    offPlanPrice: 18750, // E326
    offPlanEscY2: 0.05, // F325
    offPlanEscY3: 0.05, // G325
    postDevPremium: 0.10314396028681742, // E365
    postDevEscalation: 0.05, // F365
    postDevYear1Share: 0.5, // E363
    commissionPct: 0.025, // E225
    escrowRetentionPct: 0.05, // E318
    escrowFeePct: 0.01, // E319
  },
  hotel: {
    keys: 120.00095169980118, // E41
    adr: 1300, // E246
    adrEscalation: 0.02, // F246
    occupancyY1: 0.5, // E298
    occupancyY2: 0.55, // F298
    occupancyY3: 0.65, // G298
    otherRevenuePct: 0.4, // Hospitality!E34
    roomsCostPct: 0.5, // Hospitality!E41
    otherCostPct: 0.6, // Hospitality!E44
    undistributedPct: 0.03326990783729072 + 0.005 + 0.015 + 0.01 + 0.01, // Hospitality!E49:E53
    managementFeePct: 0.02, // Hospitality!E56
    rampUpY1: 0.09395304292484115, // Hospitality!E54
    rampUpY2: 0.05329320673808782, // Hospitality!F54
    rampUpY3: 0.00527911641329097, // Hospitality!G54
    gracePeriodMonths: 6, // F162
  },
  office: {
    nla: 5236.19106699752, // F39
    rent: 2200, // E244
    escalation: 0.02, // F244
    occupancyY1: 0.85, // E296
    occupancyY2: 0.9, // F296
    occupancyY3: 0.95, // G296
    fmPct: 0.2, // E222
    pmfPct: 0.05, // E221
    preOpeningMonths: 6,
  },
  financing: {
    alGharbiahEquity: 65_000_000, // F440
    otherInvestorEquity: 35_000_000, // F441
    saibor: 0.055, // E459
    margin: 0.03, // E460
    bankFeePct: 0.01, // E461
    sweepPct: 0.7, // E463
    offPlanUsablePct: 1, // E468
    minCashBalance: 0, // E464
    fundStructuringPct: 0.01, // E454
    fundManagementPct: 0.01, // E455
    exitCapRate: 0.075, // E471
    exitNoiGrowth: 0.02, // E472
    hurdleRate: 0.12, // F481
    developerShare: 0.2, // H481
    discountRate: 0.1, // B621
  },
};

/** Headline outputs read directly from the workbook (cached values), used for reconciliation. */
export const WORKBOOK_REFERENCE = {
  totalDevelopmentCost: 1278345470.9353087, // F211
  landCost: 355250000,
  hardCost: 710073439.181007, // SUM(F174:F195)
  offPlanRevenue: 571162068.75, // H311
  postDevRevenue: 1016369049.831081, // H312
  netSalesCollections: 1542131219.9290543, // C511
  totalNoi: 68229607.73069, // C513
  hotelNoi: 45997705.92622319, // C740
  terminalValue: 423691666.617734, // C514
  totalInflows: 2034052494.2774782, // C516
  peakDebt: 542180276.4896679, // C589
  totalInterest: 130514127.48716582, // -C577
  loanToCost: 0.3827988784339034, // L449
  incentive: 55392306.81774032, // -C598
  distributions: 891208786.2723665, // C610
  netProfit: 535958786.2723665, // C611
  equityIrr: 0.1684486279296875, // C615
  equityIrrPreIncentive: 0.1787541650390625, // C616
  equityIrrPreFees: 0.18925792480468756, // C614
  projectIrr: 0.1527704443359375, // C617
  projectIrrPostIncentive: 0.1451525732421875, // C618
  npv: 150931706.26359597, // C621
  profitabilityIndex: 1.424860538391544, // C623
  annualizedRoe: 0.1404168478524852, // C624
  moic: 2.5086806087892093, // C625
  paybackMonth: 69, // C619
} as const;

export type ReferenceKey = keyof typeof WORKBOOK_REFERENCE;
