import { SEED_PROJECTS, SEED_SCENARIOS } from "../src/lib/data/projects";
import { ask, quickInsights, route, SUGGESTED } from "../src/lib/insights";
const project = SEED_PROJECTS[0];
const scenarios = SEED_SCENARIOS.filter((s) => s.projectId === project.id);
const ctx = { project, scenarios, focus: scenarios[0] };
const t = performance.now();
for (const s of SUGGESTED) {
  const a = ask(ctx, s.intent, s.params);
  console.log("\n#", s.label, "\n ", a.headline, "\n ", a.paragraphs.join("\n  "), a.bullets ? "\n  - " + a.bullets.join("\n  - ") : "");
}
console.log("\nms", performance.now() - t);
console.log(quickInsights(ctx));
for (const q of ["what if costs rise 15%?", "prices drop by 20 percent", "explain A vs C", "compare scenario d and e", "hello"]) console.log(q, route(q, ctx));
const o = SEED_PROJECTS[1]; const os = SEED_SCENARIOS.filter(s=>s.projectId===o.id);
console.log(ask({project:o, scenarios: os, focus: os[0]}, "drivers").headline, ask({project:o, scenarios: os, focus: os[0]}, "board").headline);
