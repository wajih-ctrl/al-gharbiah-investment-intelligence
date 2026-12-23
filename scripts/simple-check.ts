import { runSimpleModel } from "../src/lib/engine/simple";
import { SEED_PROJECTS } from "../src/lib/data/projects";
for (const p of SEED_PROJECTS.slice(1)) { const r = runSimpleModel(p.baseAssumptions); const m = r.metrics;
 console.log(p.name, "units", m.units.toFixed(0), "cost", (m.totalDevelopmentCost/1e6).toFixed(0), "rev", (m.totalSalesRevenue/1e6).toFixed(0), "eqIRR", (m.equityIrr*100).toFixed(1), "projIRR", (m.projectIrr*100).toFixed(1), "debt", (m.peakDebt/1e6).toFixed(0), "moic", m.moic.toFixed(2), "N", r.months, "inc", (m.incentive/1e6).toFixed(1)); }
