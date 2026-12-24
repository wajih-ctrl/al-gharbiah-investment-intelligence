/* QA stress test: engine, scenario changes and AI answers across every project type.
   Run: npx tsx scripts/qa-stress.ts */
import { SEED_PROJECTS, SEED_SCENARIOS, type Project, type Scenario } from "../src/lib/data/projects";
import { DEFAULT_FORM, TYPE_PRESETS, toProject } from "../src/lib/new-project";
import { LEVER_DEFS, ZERO_LEVERS, type Levers } from "../src/lib/levers";
import { scenarioResult, baseResult } from "../src/lib/results";
import { drivers, fieldChanges, componentsOf } from "../src/lib/changes";
import { ask, route, quickInsights, SUGGESTED, type IntentId } from "../src/lib/insights";
import { tornado, riskRegister, reviewFlags } from "../src/lib/analysis";
import { costBuildUp } from "../src/lib/series";

const issues: string[] = [];
const fail = (m: string) => { if (issues.length < 400) issues.push(m); };

const generated: Project[] = (["Mixed-use", "Residential", "Commercial", "Hospitality"] as const).map((type, i) =>
  toProject({ ...DEFAULT_FORM, ...TYPE_PRESETS[type], type, name: `QA ${type}` }, [String(i)]),
);
const projects = [...SEED_PROJECTS, ...generated];

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mkSc = (p: Project, code: string, levers: Partial<Levers>, overrides: Scenario["overrides"] = {}): Scenario => ({
  id: `${p.id}-${code}`, projectId: p.id, code, name: `Scenario ${code}`, description: "", levers: { ...ZERO_LEVERS, ...levers },
  overrides, isBase: code === "A", createdAt: "", updatedAt: "", author: "QA", color: "#000",
});

const BAD = /\b(NaN|undefined|Infinity|null)\b|\[object Object\]/;
const INTENTS: IntentId[] = ["drivers", "construction", "prices", "best", "risks", "explain", "hotel", "financing", "exit", "delay", "board", "fallback"];
const QUESTIONS = ["what if construction costs rise 15%?", "what if prices drop 10%", "what drives returns?", "explain A vs B", "biggest risks", "summarise for the board", "what if the hotel underperforms", "what if rates go up 2%", "6 month delay", "what's the exit value", "which scenario is best", "hello", "", "costs +500%", "prices -90%"];

let runs = 0, answers = 0;
for (const p of projects) {
  const c = componentsOf(p);
  const base = baseResult(p);
  const seeded = SEED_SCENARIOS.filter((s) => s.projectId === p.id);
  const scenarios: Scenario[] = seeded.length ? [...seeded] : [mkSc(p, "A", {})];
  const tag = `[${p.name}]`;
  {
    // Land / cash equity split on the cost build-up (Costs & Revenue and Reports)
    const f = p.baseAssumptions.financing, cash = f.alGharbiahEquity + f.otherInvestorEquity;
    const land = p.baseAssumptions.development.landRate * p.baseAssumptions.development.landArea;
    const mM = (v: number) => `SAR ${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
    const row = costBuildUp(base, p.baseAssumptions.development.gfa, cash).find((l) => l.key === "land")!;
    if (Math.abs(row.value - land) > 1) fail(`${tag}: land row ${row.value} != land value ${land}`);
    if (p.engine === "corniche") {
      if (!row.label.includes("SAR 255.3M land in kind + SAR 100M cash")) fail(`${tag}: Al Corniche land label wrong: ${row.label}`);
    } else if (cash > 0.5) {
      if (Math.abs(base.metrics.equity - land - cash) > 1) fail(`${tag}: equity ${base.metrics.equity} != land + cash`);
      if (!row.label.includes(`${mM(land)} contributed in kind`) || !row.label.includes(`${mM(cash)} cash equity`)) fail(`${tag}: land label should show full land value ${mM(land)} + ${mM(cash)} cash: ${row.label}`);
      if (row.label.includes(mM(land - cash))) fail(`${tag}: land label deducts cash equity: ${row.label}`);
    }
  }

  // Extremes of every lever, and random combinations with detailed edits.
  const tests: Scenario[] = [];
  for (const d of LEVER_DEFS) { tests.push(mkSc(p, `min-${d.key}`, { [d.key]: d.min })); tests.push(mkSc(p, `max-${d.key}`, { [d.key]: d.max })); }
  for (let i = 0; i < 25; i++) {
    const l: Partial<Levers> = {};
    for (const d of LEVER_DEFS) if (rnd() < 0.4) l[d.key] = Math.round((d.min + rnd() * (d.max - d.min)) / d.step) * d.step;
    const o: Scenario["overrides"] = rnd() < 0.5 ? { financing: { saibor: 0.03 + rnd() * 0.05 } as never, development: { contingencyPct: rnd() * 0.1 } as never } : {};
    tests.push(mkSc(p, `R${i}`, l, o));
  }
  tests.push(mkSc(p, "client", { constructionCostPct: 10 }, { financing: { saibor: 0.075 } as never }));

  for (const sc of [...scenarios, ...tests]) {
    runs++;
    const r = scenarioResult(p, sc);
    const m = r.metrics as unknown as Record<string, number>;
    const lossOk = new Set(["equityIrr", "equityIrrPreIncentive", "equityIrrPreFees", "projectIrr", "projectIrrPostIncentive", "paybackMonth", "paybackYears", "annualizedRoe"]);
    for (const [k, v] of Object.entries(m)) if (typeof v === "number" && !Number.isFinite(v) && !(lossOk.has(k) && m.netProfit <= 0)) fail(`${tag} ${sc.code}: metric ${k} = ${v}`);
    if (r.months < 60) fail(`${tag} ${sc.code}: only ${r.months} months`);
    if (m.totalDevelopmentCost <= 0) fail(`${tag} ${sc.code}: dev cost ${m.totalDevelopmentCost}`);
    if (m.peakDebt < -1) fail(`${tag} ${sc.code}: negative peak debt`);
    if (Math.abs(m.equity - m.landCost) > 1 && p.engine === "corniche") fail(`${tag} ${sc.code}: equity ${m.equity} != land ${m.landCost}`);
    if (!c.hasHotel && Math.abs(m.hotelRevenue) > 1) fail(`${tag} ${sc.code}: hotel revenue without hotel`);
    if (!c.hasOffice && Math.abs(m.officeRevenue) > 1) fail(`${tag} ${sc.code}: office revenue without office`);
    if (!c.hasResi && Math.abs(m.totalSalesRevenue) > 1) fail(`${tag} ${sc.code}: sales revenue without residential`);
    if (Math.abs(m.totalNoi - (m.hotelNoi - m.hotelGraceExcluded + m.officeNoi)) > 1e3) fail(`${tag} ${sc.code}: NOI does not reconcile (${m.totalNoi} vs ${m.hotelNoi}-${m.hotelGraceExcluded}+${m.officeNoi})`);

    // Changes and per-change impacts must add up to the total.
    const ch = fieldChanges(p, sc);
    const dr = drivers(p, sc);
    const sum = dr.items.reduce((s, d) => s + d.dIrr, 0);
    if (Math.abs(sum - (dr.final.equityIrr - dr.base.equityIrr)) > 1e-6) fail(`${tag} ${sc.code}: driver IRRs sum ${sum} != total ${dr.final.equityIrr - dr.base.equityIrr}`);
    if (Math.abs(dr.final.equityIrr - m.equityIrr) > 1e-9) fail(`${tag} ${sc.code}: drivers final IRR differs from scenario IRR`);
    const anyLever = LEVER_DEFS.some((d) => sc.levers[d.key] !== 0);
    if ((anyLever || Object.keys(sc.overrides).length) && !sc.isBase && ch.length === 0 && Math.abs(m.equityIrr - base.metrics.equityIrr) > 1e-9) fail(`${tag} ${sc.code}: IRR moved but no field changes listed`);
    for (const d of dr.items) if (BAD.test(d.label + d.detail)) fail(`${tag} ${sc.code}: bad driver text "${d.label} ${d.detail}"`);
  }

  // Monotonic sanity.
  const irr = (l: Partial<Levers>) => scenarioResult(p, mkSc(p, "m", l)).metrics;
  if (irr({ constructionCostPct: 10 }).equityIrr >= base.metrics.equityIrr) fail(`${tag}: costs +10% did not lower IRR`);
  if (irr({ constructionCostPct: 10 }).totalDevelopmentCost <= base.metrics.totalDevelopmentCost) fail(`${tag}: costs +10% did not raise dev cost`);
  if (c.hasResi && irr({ resiPricePct: 10 }).equityIrr <= base.metrics.equityIrr) fail(`${tag}: prices +10% did not raise IRR`);
  if (base.metrics.peakDebt > 1 && irr({ interestBps: 200 }).totalInterest <= base.metrics.totalInterest) fail(`${tag}: +200bps did not raise interest`);
  if (c.hasHotel && irr({ hotelAdrPct: 10 }).equityIrr <= base.metrics.equityIrr) fail(`${tag}: ADR +10% did not raise IRR`);
  if (c.hasOffice && irr({ officeRentPct: 10 }).equityIrr <= base.metrics.equityIrr) fail(`${tag}: rent +10% did not raise IRR`);
  if (irr({ delayMonths: 6 }).equityIrr >= base.metrics.equityIrr) fail(`${tag}: 6-month delay did not lower IRR`);

  tornado(p, scenarios[0]).forEach((t) => { if (!Number.isFinite(t.low) || !Number.isFinite(t.high)) fail(`${tag}: tornado ${t.key} not finite`); });
  reviewFlags(p, base);
  // Risk register must quote the scenario's own (revised) inputs and only the project's own components.
  for (const sc of [...scenarios, mkSc(p, "r", { constructionCostPct: 10, interestBps: 200 })]) {
    const res = scenarioResult(p, sc);
    const txt = riskRegister(res, base, p, sc).map((r) => `${r.title} ${r.evidence} ${r.mitigation}`).join("\n");
    if (/NaN|undefined|Infinity|\[object/.test(txt)) fail(`${tag} ${sc.code}: bad value in risk register`);
    if (!c.hasResi && /residential|apartment|villa|unit sales|off-plan|sales value/i.test(txt)) fail(`${tag} ${sc.code}: residential wording in risk register`);
    if (!c.hasHotel && /\bhotel\b|\bADR\b/i.test(txt)) fail(`${tag} ${sc.code}: hotel wording in risk register`);
    if (sc.levers.constructionCostPct > 0 && !/revised construction rates/.test(txt)) fail(`${tag} ${sc.code}: risk register ignores revised construction rates`);
    if (sc.levers.interestBps > 0 && res.metrics.peakDebt > 1 && !/\(base case/.test(txt)) fail(`${tag} ${sc.code}: risk register ignores revised borrowing rate`);
  }

  // AI: every intent on every scenario, plus free-text routing.
  const aiScenarios = [...scenarios, tests.at(-1)!];
  for (const focus of aiScenarios) {
    const ctx = { project: p, scenarios: aiScenarios, focus };
    const others = aiScenarios.filter((s) => s.id !== focus.id);
    const texts: string[] = [];
    for (const intent of INTENTS) {
      for (const params of [{}, { pct: 15 }, { a: aiScenarios[0].id, b: (others[0] ?? focus).id }]) {
        try {
          const a = ask(ctx, intent, params);
          answers++;
          texts.push([a.headline, ...a.paragraphs, ...(a.bullets ?? []), ...(a.recommendations ?? []), ...(a.metrics ?? []).map((x) => `${x.label} ${x.value} ${x.delta ?? ""}`), ...a.sources].join("\n"));
        } catch (e) { fail(`${tag} ${focus.code} ${intent} ${JSON.stringify(params)}: threw ${(e as Error).message}`); }
      }
    }
    for (const q of QUESTIONS) {
      try { const rr = route(q, ctx); const a = ask(ctx, rr.intent, rr.params, q); answers++; texts.push([a.headline, ...a.paragraphs, ...(a.recommendations ?? [])].join("\n")); }
      catch (e) { fail(`${tag} ${focus.code} route "${q}": threw ${(e as Error).message}`); }
    }
    for (const s of SUGGESTED) { try { ask(ctx, s.intent, s.params); } catch (e) { fail(`${tag} suggested ${s.label}: ${(e as Error).message}`); } }
    quickInsights(ctx).forEach((q) => texts.push(q.title + " " + q.body));

    const all = texts.join("\n").split("\n").filter((l) => !/ has no /.test(l)).join("\n");
    const bad = all.match(new RegExp(`.{0,60}${BAD.source}.{0,30}`, "g"));
    if (bad) fail(`${tag} ${focus.code}: bad values in AI text: ${[...new Set(bad)].slice(0, 3).join(" | ")}`);
    if (!/apartment/i.test(JSON.stringify(p.unitNoun ?? "")) && p.engine !== "corniche" && /apartment/i.test(all)) fail(`${tag} ${focus.code}: AI says "apartment" for ${p.unitNoun} project: ${all.match(/.{0,60}apartment.{0,30}/i)?.[0]}`);
    if (p.engine !== "corniche") {
      const wb = all.split("\n").filter((l) => /workbook|xlsm|Al Corniche/i.test(l) && !/not workbook-validated/i.test(l));
      if (wb.length) fail(`${tag} ${focus.code}: AI mentions workbook/Al Corniche on illustrative project: ${wb.slice(0, 2).join(" | ").slice(0, 220)}`);
    }
    if (!c.hasHotel) { const h = all.split("\n").filter((l) => /\bhotel|\bADR\b|occupancy|RevPAR/i.test(l)); if (h.length) fail(`${tag} ${focus.code}: AI mentions hotel on a project without one: ${h.slice(0, 2).join(" | ").slice(0, 240)}`); }
    if (!c.hasOffice) { const h = all.split("\n").filter((l) => /\boffice rent|office NOI|offices? (?:lease|income)/i.test(l)); if (h.length) fail(`${tag} ${focus.code}: AI mentions offices on a project without them: ${h.slice(0, 2).join(" | ").slice(0, 240)}`); }
    if (!c.hasResi) { const h = all.split("\n").filter((l) => /off-plan|selling price|residential (?:price|sales)|units? sold|unit sales|for-sale|apartment|villa|completed-unit|sales value/i.test(l)); if (h.length) fail(`${tag} ${focus.code}: AI mentions residential sales on a project without them: ${h.slice(0, 2).join(" | ").slice(0, 240)}`); }
  }
}

console.log(`Projects ${projects.length} · model runs ${runs} · AI answers ${answers}`);
if (issues.length) { console.log(`\n${issues.length} ISSUE(S):`); for (const i of issues) console.log(" - " + i); process.exitCode = 1; }
else console.log("QA STRESS: ALL CHECKS PASSED");
