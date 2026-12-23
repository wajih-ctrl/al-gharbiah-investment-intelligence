import { runModel } from "../src/lib/engine/model";
import { AL_CORNICHE_BASE as B } from "../src/lib/engine/defaults";
const c = (o: any) => structuredClone(o);
const sc: [string, any][] = [];
sc.push(["A Base", c(B)]);
{ const a = c(B); for (const k of ["hotelCost","officeCost","resiCost","landscapingRate","podiumRate","surfaceRate","basementRate"]) a.development[k] *= 1.1; sc.push(["B Constr +10%", a]); }
{ const a = c(B); a.residential.offPlanPrice *= 0.9; sc.push(["C Resi price -10%", a]); }
{ const a = c(B); a.hotel.occupancyY1 -= .1; a.hotel.occupancyY2 -= .1; a.hotel.occupancyY3 -= .1; a.hotel.adr *= .9; sc.push(["D Hotel -10pp occ, -10% ADR", a]); }
{ const a = c(B); a.financing.saibor += 0.02; sc.push(["E Rates +200bp", a]); }
{ const a = c(B); a.development.constructionDuration = 42; sc.push(["F Delay +6m", a]); }
{ const a = c(B); a.financing.exitCapRate = 0.085; sc.push(["G Cap 8.5%", a]); }
for (const [n, a] of sc) { const m = runModel(a).metrics; console.log(n.padEnd(30), "EqIRR", (m.equityIrr*100).toFixed(2), "ProjIRR", (m.projectIrr*100).toFixed(2), "NPV", (m.npv/1e6).toFixed(1), "Debt", (m.peakDebt/1e6).toFixed(1), "Cost", (m.totalDevelopmentCost/1e6).toFixed(1), "MoIC", m.moic.toFixed(2), "Payback", m.paybackMonth, "Inc", (m.incentive/1e6).toFixed(1)); }
