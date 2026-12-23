import { runModel } from "../src/lib/engine/model";
import { AL_CORNICHE_BASE, WORKBOOK_REFERENCE } from "../src/lib/engine/defaults";
import wb from "./workbook-monthly.json";

const r = runModel(AL_CORNICHE_BASE);
let fails = 0;
console.log("=== Headline reconciliation ===");
for (const [k, ref] of Object.entries(WORKBOOK_REFERENCE)) {
  const v = (r.metrics as any)[k] as number;
  const d = Math.abs(ref) > 2 ? (v - ref) / Math.abs(ref) : v - ref;
  const ok = Math.abs(d) < 1e-4;
  if (!ok) fails++;
  console.log(`${ok ? "OK " : "XX "} ${k.padEnd(26)} engine=${v.toFixed(6).padStart(22)} workbook=${ref.toFixed(6).padStart(22)} diff=${d.toExponential(2)}`);
}
const map: Record<string, keyof typeof r.monthly> = {
  "489": "offPlanCollections", "490": "escrowRelease", "491": "escrowFees", "493": "postDevSales", "495": "commissions",
  "511": "netSales", "513": "noi", "514": "terminalValue", "530": "landscaping", "531": "constructionHotel",
  "555": "contingency", "558": "design", "569": "dmf", "570": "outflows", "574": "opsCashFlow", "577": "interest",
  "578": "fundManagement", "581": "bankFee", "582": "netPreFinancing", "589": "debtRaised", "590": "debtRepaid",
  "591": "dividends", "593": "cashBalance", "611": "investorFlows", "718": "officeRevenue", "736": "fmCost",
  "740": "hotelNoi", "742": "hotelGrace", "773": "debtBalance",
};
console.log("\n=== Monthly series (max abs diff over 85 months) ===");
for (const [row, key] of Object.entries(map)) {
  const ref = (wb as any)[row].vals as (number | null)[];
  const eng = r.monthly[key];
  let maxd = 0, at = -1;
  for (let m = 0; m < ref.length; m++) {
    const d = Math.abs((eng[m] ?? 0) - (Number(ref[m]) || 0));
    if (d > maxd) { maxd = d; at = m; }
  }
  const ok = maxd < 1;
  if (!ok) fails++;
  console.log(`${ok ? "OK " : "XX "} row ${row} ${String(key).padEnd(20)} maxDiff=${maxd.toFixed(4)} ${at >= 0 && !ok ? `@m${at} eng=${eng[at]} wb=${ref[at]}` : ""}`);
}
console.log(fails ? `\n${fails} checks failed` : "\nALL CHECKS PASSED");
