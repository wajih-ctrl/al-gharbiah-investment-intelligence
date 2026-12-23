/**
 * Simplified illustrative engine for projects other than Al Corniche.
 *
 * Deliberately simpler than the validated workbook engine: straight-line
 * construction spend, off-plan collections spread evenly over construction
 * (no milestone gating / escrow), post-completion sales over 24 months,
 * stabilised hotel & office NOI without ramp-up. Outputs are ILLUSTRATIVE.
 * Funding waterfall, incentive and return metrics reuse the shared finalize().
 */

import { eomonth } from "./finance";
import { finalize, type HotelAnnualAcc } from "./model";
import type { Assumptions, ModelResult, MonthlySeries } from "./types";

const MODEL_START = new Date(Date.UTC(2027, 0, 31));

export function runSimpleModel(a: Assumptions): ModelResult {
  const dev = a.development;
  const res = a.residential;
  const htl = a.hotel;
  const off = a.office;
  const fin = a.financing;

  const CS = Math.max(2, Math.round(dev.constructionStart));
  const CD = Math.max(6, Math.round(dev.constructionDuration));
  const CE = CS + CD - 1;
  const OPS = CE + 1;
  const OD = Math.max(12, Math.round(dev.operationsDuration));
  const N = OPS + OD - 1;
  const DD = Math.max(1, Math.min(Math.round(dev.designDuration), CE));
  const len = N + 1;

  const dates: Date[] = [];
  for (let m = 0; m <= N; m++) {
    dates.push(m === 0 ? new Date(MODEL_START.getTime() - 86_400_000) : eomonth(MODEL_START, m - 1));
  }

  const hotelBua = dev.gfa * dev.hotelShare;
  const officeBua = dev.gfa * dev.officeShare;
  const resiBua = dev.gfa * Math.max(0, 1 - dev.hotelShare - dev.officeShare);
  const saleable = resiBua * res.efficiency;
  const units = res.unitSize > 0 ? saleable / res.unitSize : 0;

  const landCost = dev.landRate * dev.landArea;
  const landscapingTotal = dev.landscapingRate * dev.landscapingArea;
  const cHotel = dev.hotelCost * hotelBua;
  const cOffice = dev.officeCost * officeBua;
  const cResi = dev.resiCost * resiBua;
  const parkingTotal =
    dev.podiumRate * dev.podiumArea + dev.surfaceRate * dev.surfaceArea + dev.basementRate * dev.basementArea;
  const hardTotal = landscapingTotal + cHotel + cOffice + cResi + parkingTotal;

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
  const M = {} as MonthlySeries;
  for (const k of keys) M[k] = new Array<number>(len).fill(0);

  M.land[0] = -landCost;
  for (let m = 1; m <= N; m++) {
    if (m <= DD) M.design[m] = (-dev.designPct * hardTotal) / DD;
    if (m >= CS && m <= CE) {
      M.constructionHotel[m] = -cHotel / CD;
      M.constructionOffice[m] = -cOffice / CD;
      M.constructionResi[m] = -cResi / CD;
      M.parking[m] = -parkingTotal / CD;
      M.landscaping[m] = -landscapingTotal / CD;
    }
    M.constructionProgress[m] = Math.min(1, Math.max(0, (m - CS + 1) / CD));
    const hard = M.landscaping[m] + M.constructionHotel[m] + M.constructionOffice[m] + M.constructionResi[m] + M.parking[m];
    M.contingency[m] = hard * dev.contingencyPct;
    M.softCost[m] = hard * dev.softPct;
    M.marketing[m] = hard * dev.marketingPct;
    M.dmf[m] = hard * dev.dmfPct;
  }

  // Residential — even collections
  const offPlanUnits = units * res.offPlanShare;
  const postUnits = units - offPlanUnits;
  const avgOffPrice = res.offPlanPrice * (1 + (res.offPlanEscY2 + res.offPlanEscY3) / 3);
  const offPlanTotal = offPlanUnits * res.unitSize * avgOffPrice;
  const postPrice = res.offPlanPrice * (1 + res.offPlanEscY2) * (1 + res.offPlanEscY3) * (1 + res.postDevPremium);
  const postDevTotal = postUnits * res.unitSize * postPrice * (1 + res.postDevEscalation / 2);
  const postMonths = Math.min(24, OD);
  for (let m = 1; m <= N; m++) {
    if (m >= CS && m <= CE) M.offPlanCollections[m] = offPlanTotal / CD;
    if (m >= OPS && m < OPS + postMonths) M.postDevSales[m] = postDevTotal / postMonths;
    M.commissions[m] = -(M.offPlanCollections[m] + M.postDevSales[m]) * res.commissionPct;
    M.netSales[m] = M.offPlanCollections[m] + M.postDevSales[m] + M.commissions[m];
  }

  // Hotel — stabilised margin by operating year
  const hotelAnnualMap: HotelAnnualAcc = new Map();
  const occH = [htl.occupancyY1, htl.occupancyY2, htl.occupancyY3];
  for (let m = OPS; m <= N && htl.keys > 0; m++) {
    const opYear = Math.floor((m - OPS) / 12) + 1;
    const occ = occH[Math.min(opYear, 3) - 1];
    const adr = htl.adr * Math.pow(1 + htl.adrEscalation, opYear - 1);
    const available = htl.keys * dates[m].getUTCDate();
    const rooms = available * occ * adr;
    const other = rooms * htl.otherRevenuePct;
    const total = rooms + other;
    const costs = rooms * htl.roomsCostPct + other * htl.otherCostPct + total * (htl.undistributedPct + htl.managementFeePct);
    M.hotelRoomsRevenue[m] = rooms;
    M.hotelRevenue[m] = total;
    M.hotelNoi[m] = total - costs;
    const y = dates[m].getUTCFullYear();
    const rec = hotelAnnualMap.get(y) ?? { occN: 0, occD: 0, rooms: 0, other: 0, revenue: 0, costs: 0, noi: 0, roomsSold: 0 };
    rec.occN += available * occ;
    rec.occD += available;
    rec.rooms += rooms;
    rec.other += other;
    rec.revenue += total;
    rec.costs += costs;
    rec.noi += total - costs;
    rec.roomsSold += available * occ;
    hotelAnnualMap.set(y, rec);
  }

  // Office
  const occO = [off.occupancyY1, off.occupancyY2, off.occupancyY3];
  for (let m = OPS; m <= N && off.nla > 0; m++) {
    const opYear = Math.floor((m - OPS) / 12) + 1;
    const gross = (off.rent / 12) * Math.pow(1 + off.escalation, opYear - 1) * off.nla;
    M.officeGross[m] = gross;
    M.officeRevenue[m] = gross * occO[Math.min(opYear, 3) - 1];
    M.pmf[m] = -gross * off.pmfPct;
    M.officeNet[m] = M.officeRevenue[m] + M.pmf[m];
  }

  for (let m = 0; m <= N; m++) M.noi[m] = M.officeNet[m] + M.hotelNoi[m];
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
    M, keys, dates, N, CE, devEnd: Math.max(CE, DD), dlpEnd: CE + Math.round(dev.dlpMonths) - 1, fin, landCost,
    equityTotal: landCost + fin.alGharbiahEquity + fin.otherInvestorEquity,
    hardTotal, cHotel, cOffice, cResi, parkingTotal, landscapingTotal, offPlanTotal, postDevTotal, exitNoi, units,
    offPlanUnits, postUnits, saleable, keysCount: htl.keys, nla: off.nla, hotelBua, officeBua, resiBua, hotelAnnualMap,
  });
}
