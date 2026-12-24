/**
 * Al Corniche monthly financial engine.
 *
 * A faithful TypeScript port of the calculation chain in
 * "Al Corniche Project_20261218.xlsm" (sheet "Al Corniche Project" rows 124–625
 * and sheet "Hospitality" rows 19–122):
 *
 *  1. Development costs phased monthly (design, construction S-curve, landscaping)
 *  2. Off-plan sales: bookings → payment plan → collections gated by 5% construction
 *     milestones, 5% escrow retention released after the defect-liability period
 *  3. Post-development sales over the two years after completion
 *  4. Hotel P&L (USALI-style) and office lease NOI, exit value on forward NOI / cap rate
 *  5. Debt funding of shortfalls with capitalised interest during construction,
 *     post-completion cash sweep (70% debt / 30% dividends) until repaid
 *  6. Developer incentive above a 12% hurdle (20% of excess FV)
 *  7. XIRR / XNPV returns on month-end dates, exactly as the workbook
 */

import { eomonth, rri, sum, xirr, xnpv } from "./finance";
import type {
  AnnualRow,
  Assumptions,
  ComponentBreakdown,
  ModelMetrics,
  ModelResult,
  MonthlySeries,
} from "./types";

const MODEL_START = new Date(Date.UTC(2027, 0, 31));

/** Excel criteria strings round numbers to 15 significant digits. */
const xl = (v: number) => Number(v.toPrecision(15));

function zeros(n: number) {
  return new Array<number>(n).fill(0);
}

export function runModel(a: Assumptions): ModelResult {
  const dev = a.development;
  const res = a.residential;
  const htl = a.hotel;
  const off = a.office;
  const fin = a.financing;

  // ---------- Timeline ----------
  const CS = Math.max(2, Math.round(dev.constructionStart));
  const CD = Math.max(6, Math.round(dev.constructionDuration));
  const CE = CS + CD - 1; // construction end month
  const OPS = CE + 1; // operations / post-dev sales start
  const OD = Math.max(12, Math.round(dev.operationsDuration));
  const N = OPS + OD - 1; // final month (exit)
  const DD = Math.max(1, Math.min(Math.round(dev.designDuration), CE));
  const LD = Math.max(1, Math.min(Math.round(dev.landscapingDuration), CD));
  const devEnd = Math.max(CE, DD); // MAX(G124:G136)
  const dlpEnd = CE + Math.round(dev.dlpMonths) - 1; // G137
  const len = N + 1;

  const dates: Date[] = [];
  for (let m = 0; m <= N; m++) {
    dates.push(m === 0 ? new Date(MODEL_START.getTime() - 86_400_000) : eomonth(MODEL_START, m - 1));
  }
  const daysIn = (m: number) => dates[m].getUTCDate();

  // ---------- Areas ----------
  const hotelBua = dev.gfa * dev.hotelShare;
  const officeBua = dev.gfa * dev.officeShare;
  const resiBua = dev.gfa * Math.max(0, 1 - dev.hotelShare - dev.officeShare);
  const saleable = resiBua * res.efficiency;
  const units = saleable / res.unitSize;

  // ---------- Development costs ----------
  const landCost = dev.landRate * dev.landArea;
  const landscapingTotal = dev.landscapingRate * dev.landscapingArea;
  const cHotel = dev.hotelCost * hotelBua;
  const cOffice = dev.officeCost * officeBua;
  const cResi = dev.resiCost * resiBua;
  const parkingTotal =
    dev.podiumRate * dev.podiumArea + dev.surfaceRate * dev.surfaceArea + dev.basementRate * dev.basementArea;
  const hardTotal = landscapingTotal + cHotel + cOffice + cResi + parkingTotal;
  const designTotal = dev.designPct * hardTotal;

  const M = {} as MonthlySeries;
  const keys: (keyof MonthlySeries)[] = [
    "offPlanCollections", "escrowRelease", "escrowFees", "postDevSales", "commissions", "netSales",
    "officeGross", "officeRevenue", "fmRevenue", "fmCost", "pmf", "officeNet", "hotelRevenue",
    "hotelRoomsRevenue", "hotelNoi", "hotelGrace", "noi", "terminalValue", "inflows", "land",
    "landscaping", "constructionHotel", "constructionOffice", "constructionResi", "parking",
    "contingency", "design", "softCost", "marketing", "dmf", "outflows", "opsCashFlow", "interest",
    "fundManagement", "fundStructuring", "bankFee", "netPreFinancing", "equity", "debtRaised",
    "debtRepaid", "dividends", "cashBalance", "debtBalance", "incentive", "investorFlows",
    "cumulativeInvestor", "constructionProgress",
  ];
  for (const k of keys) M[k] = zeros(len);

  M.land[0] = -landCost;
  let progress = 0;
  for (let m = 1; m <= N; m++) {
    if (m <= DD) M.design[m] = -designTotal / DD;
    const inCon = m >= CS && m <= CE;
    if (inCon) {
      const f = 1 / CD;
      M.constructionHotel[m] = -cHotel * f;
      M.constructionOffice[m] = -cOffice * f;
      M.constructionResi[m] = -cResi * f;
      M.parking[m] = -parkingTotal * f;
      progress += f;
    }
    M.constructionProgress[m] = Math.min(1, progress);
    if (m >= CE - LD + 1 && m <= CE) M.landscaping[m] = -landscapingTotal / LD;
    const hard =
      M.landscaping[m] + M.constructionHotel[m] + M.constructionOffice[m] + M.constructionResi[m] + M.parking[m];
    M.contingency[m] = hard * dev.contingencyPct;
    M.softCost[m] = hard * dev.softPct;
    M.marketing[m] = hard * dev.marketingPct;
    M.dmf[m] = hard * dev.dmfPct;
  }

  // ---------- Residential off-plan sales ----------
  const offPlanUnits = units * res.offPlanShare;
  const ky0 = Math.ceil(CS / 12); // first sales model-year
  const offPrices = [
    res.offPlanPrice,
    res.offPlanPrice * (1 + res.offPlanEscY2),
    res.offPlanPrice * (1 + res.offPlanEscY2) * (1 + res.offPlanEscY3),
  ];
  const bookings = offPrices.map((p) => p * res.unitSize * (offPlanUnits / 3));
  const offPlanTotal = sum(bookings); // H311

  const eligible = (y: number, from: number, to: number) => {
    const out: number[] = [];
    for (let m = Math.max(1, (y - 1) * 12 + 1); m <= Math.min(y * 12, N); m++) if (m >= from && m <= to) out.push(m);
    return out;
  };

  const bookingMonthly = zeros(len);
  const planMonthly = zeros(len);
  const w = [1 / 3, 1 / 3, 1 / 3];
  for (let k = 0; k < 3; k++) {
    const yrs = eligible(ky0 + k, CS, N);
    for (const m of yrs) bookingMonthly[m] += bookings[k] / yrs.length;
    // payment plan: bookings of year k collected through the remaining off-plan years
    let assigned = 0;
    for (let j = k; j < 3; j++) {
      const cumW = w.slice(0, j + 1).reduce((s, v) => s + v, 0);
      const share = cumW - assigned;
      assigned += share;
      const months = eligible(ky0 + j, CS, N);
      for (const m of months) planMonthly[m] += (share * bookings[k]) / months.length;
    }
  }

  // collections gated by construction progress in 5% steps
  let cumPlan = 0;
  let stepPrev = 0;
  let collected = 0;
  const collection359 = zeros(len);
  for (let m = 1; m <= N; m++) {
    cumPlan += offPlanTotal ? planMonthly[m] / offPlanTotal : 0;
    const prog = xl(M.constructionProgress[m]);
    let stepCum = 0;
    for (let t = 0; t <= 20; t++) if (xl(t * 0.05) <= prog) stepCum = t * 0.05;
    stepCum = Math.min(1, stepCum);
    const inc = m >= CS ? stepCum - stepPrev : 0;
    if (m >= CS) stepPrev = stepCum;
    const target = Math.min(cumPlan, m >= CS ? stepCum : 0) * offPlanTotal;
    if (m <= CE) {
      if (inc > 1e-12) collection359[m] = target - collected;
    } else {
      collection359[m] = target - collected;
    }
    collected += collection359[m];
  }
  for (let m = 1; m <= N; m++) {
    M.offPlanCollections[m] = m >= CS ? collection359[m] * (1 - res.escrowRetentionPct) : 0;
    if (m === dlpEnd) M.escrowRelease[m] = offPlanTotal * res.escrowRetentionPct;
    M.escrowFees[m] = -(M.offPlanCollections[m] + M.escrowRelease[m]) * res.escrowFeePct;
  }

  // ---------- Post-development sales ----------
  const postUnits = units - offPlanUnits;
  const py0 = Math.ceil(OPS / 12);
  const postEnd = OPS + 24 - 1;
  const postPrice1 = (1 + res.postDevPremium) * offPrices[2];
  const postPrices = [postPrice1, postPrice1 * (1 + res.postDevEscalation)];
  const postShares = [res.postDevYear1Share, 1 - res.postDevYear1Share];
  let postDevTotal = 0;
  for (let k = 0; k < 2; k++) {
    const rev = postPrices[k] * res.unitSize * postUnits * postShares[k];
    const months = eligible(py0 + k, OPS, Math.min(postEnd, N));
    if (!months.length) continue;
    postDevTotal += rev;
    for (const m of months) M.postDevSales[m] += rev / months.length;
  }
  for (let m = 0; m <= N; m++) {
    const booking = m >= CS && m <= N ? bookingMonthly[m] : 0;
    M.commissions[m] = -(M.postDevSales[m] + booking) * res.commissionPct;
    M.netSales[m] =
      M.offPlanCollections[m] + M.escrowRelease[m] + M.escrowFees[m] + M.postDevSales[m] + M.commissions[m];
  }

  // ---------- Hotel ----------
  const hotelAnnualMap: HotelAnnualAcc = new Map();
  const occH = [htl.occupancyY1, htl.occupancyY2, htl.occupancyY3];
  const rampH = [htl.rampUpY1, htl.rampUpY2, htl.rampUpY3];
  for (let m = OPS; m <= N; m++) {
    const opYear = Math.floor((m - OPS) / 12) + 1;
    const occ = occH[Math.min(opYear, 3) - 1];
    const adr = htl.adr * Math.pow(1 + htl.adrEscalation, opYear - 1);
    const available = htl.keys * daysIn(m);
    const roomsRev = available * occ * adr;
    const other = roomsRev * htl.otherRevenuePct;
    const total = roomsRev + other;
    const dept = roomsRev * htl.roomsCostPct + other * htl.otherCostPct;
    const undist = total * (htl.undistributedPct + htl.managementFeePct + (rampH[opYear - 1] ?? 0));
    const noi = total - dept - undist;
    M.hotelRoomsRevenue[m] = roomsRev;
    M.hotelRevenue[m] = total;
    M.hotelNoi[m] = noi;
    if (m < OPS + htl.gracePeriodMonths) M.hotelGrace[m] = -noi;
    const y = dates[m].getUTCFullYear();
    const rec = hotelAnnualMap.get(y) ?? { occN: 0, occD: 0, rooms: 0, other: 0, revenue: 0, costs: 0, noi: 0, roomsSold: 0 };
    rec.occN += available * occ;
    rec.occD += available;
    rec.rooms += roomsRev;
    rec.other += other;
    rec.revenue += total;
    rec.costs += dept + undist;
    rec.noi += noi;
    rec.roomsSold += available * occ;
    hotelAnnualMap.set(y, rec);
  }

  // ---------- Office ----------
  const occO = [off.occupancyY1, off.occupancyY2, off.occupancyY3];
  const officeEnd = OPS + OD - 1;
  const grossAt = (m: number) => {
    const opYear = Math.floor((m - OPS) / 12) + 1;
    return (off.rent / 12) * Math.pow(1 + off.escalation, opYear - 1) * off.nla;
  };
  for (let m = 1; m <= N; m++) {
    const inOps = m >= OPS && m <= officeEnd;
    if (inOps) {
      const opYear = Math.floor((m - OPS) / 12) + 1;
      const gross = grossAt(m);
      M.officeGross[m] = gross;
      M.officeRevenue[m] = gross * occO[Math.min(opYear, 3) - 1];
      M.fmRevenue[m] = M.officeRevenue[m] * off.fmPct;
    }
    const pre = OPS - m > 0 && OPS - m <= off.preOpeningMonths;
    const base = pre ? grossAt(OPS) : M.officeGross[m];
    M.fmCost[m] = -base * off.fmPct;
    M.pmf[m] = -base * off.pmfPct;
    M.officeNet[m] = M.officeRevenue[m] + M.fmRevenue[m] + M.fmCost[m] + M.pmf[m];
  }

  // ---------- NOI, exit value, operating cash flow ----------
  for (let m = 0; m <= N; m++) {
    M.noi[m] = M.officeNet[m] + M.hotelNoi[m] + M.hotelGrace[m];
  }
  const exitNoi = M.noi[N] * 12;
  M.terminalValue[N] = fin.exitCapRate > 0 ? (exitNoi * (1 + fin.exitNoiGrowth)) / fin.exitCapRate : 0;

  for (let m = 0; m <= N; m++) {
    M.inflows[m] = M.netSales[m] + M.noi[m] + M.terminalValue[m];
    M.outflows[m] =
      M.land[m] + M.landscaping[m] + M.constructionHotel[m] + M.constructionOffice[m] + M.constructionResi[m] +
      M.parking[m] + M.contingency[m] + M.design[m] + M.softCost[m] + M.marketing[m] + M.dmf[m];
    M.opsCashFlow[m] = M.inflows[m] + M.outflows[m];
  }

  return finalize({
    M, keys, dates, N, CE, devEnd, dlpEnd, fin, landCost, equityTotal: landCost, hardTotal, cHotel, cOffice, cResi,
    parkingTotal, landscapingTotal, offPlanTotal, postDevTotal, exitNoi, units, offPlanUnits, postUnits, saleable,
    keysCount: htl.keys, nla: off.nla, hotelBua, officeBua, resiBua, hotelAnnualMap,
  });
}

export type HotelAnnualAcc = Map<number, { occN: number; occD: number; rooms: number; other: number; revenue: number; costs: number; noi: number; roomsSold: number }>;

export interface FinalizeCtx {
  M: MonthlySeries;
  keys: (keyof MonthlySeries)[];
  dates: Date[];
  N: number;
  CE: number;
  devEnd: number;
  dlpEnd: number;
  fin: Assumptions["financing"];
  landCost: number;
  equityTotal: number;
  hardTotal: number;
  cHotel: number;
  cOffice: number;
  cResi: number;
  parkingTotal: number;
  landscapingTotal: number;
  offPlanTotal: number;
  postDevTotal: number;
  exitNoi: number;
  units: number;
  offPlanUnits: number;
  postUnits: number;
  saleable: number;
  keysCount: number;
  nla: number;
  hotelBua: number;
  officeBua: number;
  resiBua: number;
  hotelAnnualMap: HotelAnnualAcc;
}

/** Shared funding waterfall, developer incentive, returns and roll-ups. */
export function finalize(ctx: FinalizeCtx): ModelResult {
  const {
    M, keys, dates, N, CE, devEnd, dlpEnd, fin, landCost, equityTotal, hardTotal, cHotel, cOffice, cResi,
    parkingTotal, landscapingTotal, offPlanTotal, postDevTotal, exitNoi, units, offPlanUnits, postUnits, saleable,
    keysCount, nla, hotelBua, officeBua, resiBua, hotelAnnualMap,
  } = ctx;
  // ---------- Funding & waterfall (bank fee is circular on loan size → fixed-point) ----------
  const rate = fin.saibor + fin.margin;
  M.equity[0] = equityTotal;
  M.fundStructuring[0] = -fin.fundStructuringPct * equityTotal;
  for (let m = 1; m <= N; m++) M.fundManagement[m] = -(fin.fundManagementPct * equityTotal) / 12;

  let loanGuess = 540_000_000;
  let totalRaised = 0;
  for (let iter = 0; iter < 30; iter++) {
    M.bankFee.fill(0);
    M.bankFee[0] = -fin.bankFeePct * loanGuess;
    let closing = 0;
    let cumPrev = 0;
    let cumHeldPrev = 0;
    totalRaised = 0;
    for (let m = 0; m <= N; m++) {
      const opening = closing;
      const interest = (opening * rate) / 12;
      const held = m <= devEnd ? (1 - fin.offPlanUsablePct) * M.offPlanCollections[m] : 0;
      const eq = M.equity[m];
      const fees = M.fundManagement[m] + M.fundStructuring[m] + M.bankFee[m];
      const raised =
        (m <= devEnd ? interest : 0) -
        Math.min(0, eq + (cumPrev - (m <= devEnd ? cumHeldPrev : 0)) + (M.opsCashFlow[m] - held) + fees);
      const net = M.opsCashFlow[m] - interest + fees;
      const inMinCashWindow = m < dlpEnd;
      const avail = inMinCashWindow
        ? Math.max(0, net + eq + cumPrev + raised - fin.minCashBalance)
        : net + eq + cumPrev + raised;
      let repaid = 0;
      if (m === N) repaid = -Math.max(0, opening + raised);
      else if (m > devEnd) repaid = -Math.min(Math.max(0, opening + raised), Math.max(0, avail * fin.sweepPct));
      let div = 0;
      if (m === N) div = -(cumPrev + net + repaid);
      else if (m > devEnd)
        div = -Math.max(0, net + raised + repaid + cumPrev - (inMinCashWindow ? fin.minCashBalance : 0));
      const finTotal = eq + raised + repaid + div;
      const cum = cumPrev + finTotal + net;
      closing = opening + raised + repaid;

      M.interest[m] = -interest;
      M.netPreFinancing[m] = net;
      M.debtRaised[m] = raised;
      M.debtRepaid[m] = repaid;
      M.dividends[m] = div;
      M.cashBalance[m] = cum;
      M.debtBalance[m] = closing;
      totalRaised += raised;
      cumPrev = cum;
      cumHeldPrev += held;
    }
    if (Math.abs(totalRaised - loanGuess) < 0.01) break;
    loanGuess = totalRaised;
  }

  // ---------- Developer incentive (hurdle) ----------
  const preIncentive = M.dividends.map((d, m) => -M.equity[m] - d);
  const years = N / 12;
  const fvExcess = xnpv(fin.hurdleRate, preIncentive, dates) * Math.pow(1 + fin.hurdleRate, years);
  const incentive = Math.max(0, fvExcess * fin.developerShare);
  M.incentive[N] = -incentive;

  let cumInv = 0;
  for (let m = 0; m <= N; m++) {
    M.investorFlows[m] = -M.equity[m] + (M.incentive[m] - M.dividends[m]);
    cumInv += M.investorFlows[m];
    M.cumulativeInvestor[m] = cumInv;
  }

  // ---------- Returns ----------
  const inv = M.investorFlows;
  const preInc = inv.map((v, m) => v - M.incentive[m]);
  const preFees = inv.map((v, m) => v - M.fundManagement[m] - M.fundStructuring[m] - M.incentive[m]);
  const project = M.opsCashFlow.map((v, m) => v + M.fundManagement[m] + M.fundStructuring[m]);
  const projectPost = project.map((v, m) => v + M.incentive[m]);

  const distributions = sum(M.dividends.map((d, m) => -d + M.incentive[m]));
  const npv = xnpv(fin.discountRate, inv, dates);
  let paybackMonth = NaN;
  for (let m = 0; m <= N; m++) if (M.cumulativeInvestor[m] > 0) { paybackMonth = m; break; }

  // Total uses (workbook K452) — through construction end
  let finCostsToCE = 0;
  let opexToCE = 0;
  for (let m = 0; m <= Math.min(CE, N); m++) {
    finCostsToCE -= M.interest[m] + M.fundManagement[m] + M.fundStructuring[m] + M.bankFee[m];
    opexToCE -= M.escrowFees[m] + M.postDevSales[m] + M.commissions[m] + M.fmRevenue[m] + M.fmCost[m] + M.pmf[m];
  }
  const devCostExLand = -sum(M.outflows) - landCost;
  const totalUses = landCost + devCostExLand + finCostsToCE + opexToCE;

  const softTotal = -(sum(M.contingency) + sum(M.design) + sum(M.softCost) + sum(M.marketing));
  const dmfTotal = -sum(M.dmf);
  const totalDevelopmentCost = -sum(M.outflows);
  const officeRevenueTotal = sum(M.officeRevenue);
  const hotelRevenueTotal = sum(M.hotelRevenue);
  const totalRevenue = offPlanTotal + postDevTotal + officeRevenueTotal + sum(M.fmRevenue) + hotelRevenueTotal + M.terminalValue[N];
  const totalInflows = sum(M.inflows);

  const metrics: ModelMetrics = {
    landCost,
    hardCost: hardTotal,
    constructionCost: cHotel + cOffice + cResi,
    parkingCost: parkingTotal,
    softCosts: softTotal,
    dmf: dmfTotal,
    totalDevelopmentCost,
    offPlanRevenue: offPlanTotal,
    postDevRevenue: postDevTotal,
    totalSalesRevenue: offPlanTotal + postDevTotal,
    netSalesCollections: sum(M.netSales),
    officeRevenue: officeRevenueTotal,
    hotelRevenue: hotelRevenueTotal,
    hotelNoi: sum(M.hotelNoi),
    hotelGraceExcluded: -sum(M.hotelGrace),
    officeNoi: sum(M.officeNet),
    totalNoi: sum(M.noi),
    exitNoi,
    terminalValue: M.terminalValue[N],
    totalInflows,
    totalRevenue,
    grossProfit: totalInflows - totalDevelopmentCost,
    equity: equityTotal,
    peakDebt: totalRaised,
    totalInterest: -sum(M.interest),
    bankFee: -sum(M.bankFee),
    fundFees: -(sum(M.fundManagement) + sum(M.fundStructuring)),
    loanToCost: totalUses ? totalRaised / totalUses : 0,
    totalUses,
    incentive,
    equityIrr: xirr(inv, dates),
    equityIrrPreIncentive: xirr(preInc, dates),
    equityIrrPreFees: xirr(preFees, dates),
    projectIrr: xirr(project, dates),
    projectIrrPostIncentive: xirr(projectPost, dates),
    npv,
    profitabilityIndex: npv / equityTotal + 1,
    annualizedRoe: rri(years, equityTotal, distributions),
    moic: distributions / equityTotal,
    roi: sum(inv) / equityTotal,
    netProfit: sum(inv),
    distributions,
    paybackMonth,
    paybackYears: paybackMonth / 12,
    peakFunding: Math.max(...M.debtBalance) + equityTotal,
    units,
    offPlanUnits,
    postDevUnits: postUnits,
    saleableArea: saleable,
    avgSalePrice: saleable ? (offPlanTotal + postDevTotal) / saleable : 0,
    hotelKeys: keysCount,
    officeNla: nla,
    devMargin: totalDevelopmentCost ? (totalInflows - totalDevelopmentCost) / totalDevelopmentCost : 0,
  };

  // ---------- Annual roll-up (calendar years; day-0 closing falls in the first year) ----------
  const annualMap = new Map<number, AnnualRow>();
  for (let m = 0; m <= N; m++) {
    const y = dates[m].getUTCFullYear();
    const row = annualMap.get(y) ?? ({ year: y } as AnnualRow);
    for (const k of keys) {
      if (k === "cashBalance" || k === "debtBalance" || k === "cumulativeInvestor" || k === "constructionProgress") {
        row[k] = M[k][m];
      } else {
        row[k] = (row[k] ?? 0) + M[k][m];
      }
    }
    annualMap.set(y, row);
  }
  const annual = [...annualMap.values()];

  // ---------- Component allocation (workbook allocation keys) ----------
  const bays = { hotel: keysCount * 0.5, office: Math.round(officeBua / 25), resi: units * 1.5 };
  const baysTotal = bays.hotel + bays.office + bays.resi || 1;
  const buaTotal = hotelBua + officeBua + resiBua || 1;
  const parkAlloc = {
    hotel: (parkingTotal * bays.hotel) / baysTotal,
    office: (parkingTotal * bays.office) / baysTotal,
    resi: (parkingTotal * bays.resi) / baysTotal,
  };
  const hardAlloc = {
    hotel: cHotel + parkAlloc.hotel + (landscapingTotal * hotelBua) / buaTotal,
    office: cOffice + parkAlloc.office + (landscapingTotal * officeBua) / buaTotal,
    resi: cResi + parkAlloc.resi + (landscapingTotal * resiBua) / buaTotal,
  };
  const hardSum = hardAlloc.hotel + hardAlloc.office + hardAlloc.resi || 1;
  const noiExitHotel = (M.hotelNoi[N] + M.hotelGrace[N]) * 12;
  const noiExitOffice = M.officeNet[N] * 12;
  const exitShareHotel = exitNoi ? noiExitHotel / exitNoi : 0;
  const mk = (
    component: ComponentBreakdown["component"],
    bua: number,
    key: "hotel" | "office" | "resi",
    revenue: number,
    exitValue: number,
  ): ComponentBreakdown => {
    const land = (landCost * bua) / buaTotal;
    const share = hardAlloc[key] / hardSum;
    const construction = key === "hotel" ? cHotel : key === "office" ? cOffice : cResi;
    const landscapeShare = (landscapingTotal * bua) / buaTotal;
    const soft = softTotal * share;
    const dmf = dmfTotal * share;
    const totalCost = land + construction + landscapeShare + parkAlloc[key] + soft + dmf;
    const profit = revenue + exitValue - totalCost;
    return {
      component,
      bua,
      land,
      construction: construction + landscapeShare,
      parking: parkAlloc[key],
      soft,
      dmf,
      totalCost,
      revenue,
      exitValue,
      profit,
      margin: totalCost ? profit / totalCost : 0,
    };
  };
  const resiNet = offPlanTotal + postDevTotal + sum(M.commissions) + sum(M.escrowFees);
  const components: ComponentBreakdown[] = [
    mk("Residential", resiBua, "resi", resiNet, 0),
    mk("Hotel", hotelBua, "hotel", sum(M.hotelNoi) + sum(M.hotelGrace), M.terminalValue[N] * exitShareHotel),
    mk("Offices", officeBua, "office", sum(M.officeNet), M.terminalValue[N] * (1 - exitShareHotel)),
  ];
  void noiExitOffice;

  const hotelAnnual = [...hotelAnnualMap.entries()].map(([year, r]) => ({
    year,
    occupancy: r.occD ? r.occN / r.occD : 0,
    adr: r.roomsSold ? r.rooms / r.roomsSold : 0,
    revpar: r.occD ? r.rooms / r.occD : 0,
    rooms: r.rooms,
    other: r.other,
    revenue: r.revenue,
    costs: r.costs,
    noi: r.noi,
    margin: r.revenue ? r.noi / r.revenue : 0,
  }));

  return { months: N, dates, monthly: M, annual, metrics, components, hotelAnnual };
}
