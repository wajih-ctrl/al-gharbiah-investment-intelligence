"use client";

import { useMemo } from "react";
import { runModel } from "./engine/model";
import { runSimpleModel } from "./engine/simple";
import type { Assumptions, ModelResult } from "./engine/types";
import { applyLevers, applyOverrides } from "./levers";
import type { Project, Scenario } from "./data/projects";
import { useApp } from "./store";
import { ROLE_BY_ID } from "./roles";

const cache = new Map<string, ModelResult>();

export function compute(engine: Project["engine"], a: Assumptions): ModelResult {
  const key = engine + JSON.stringify(a);
  const hit = cache.get(key);
  if (hit) return hit;
  const r = engine === "corniche" ? runModel(a) : runSimpleModel(a);
  if (cache.size > 400) cache.clear();
  cache.set(key, r);
  return r;
}

export function scenarioAssumptions(project: Project, sc: Pick<Scenario, "levers" | "overrides">): Assumptions {
  // Detailed edits first, then levers on top: a "+10% construction" lever scales hand-edited cost rates too.
  return applyLevers(applyOverrides(project.baseAssumptions, sc.overrides), sc.levers);
}

export function scenarioResult(project: Project, sc: Pick<Scenario, "levers" | "overrides">) {
  return compute(project.engine, scenarioAssumptions(project, sc));
}

export function baseResult(project: Project) {
  return compute(project.engine, project.baseAssumptions);
}

export function useProject(id: string | undefined) {
  return useApp((s) => s.projects.find((p) => p.id === id));
}

export function useProjectScenarios(projectId: string | undefined) {
  const all = useApp((s) => s.scenarios);
  return useMemo(() => all.filter((x) => x.projectId === projectId), [all, projectId]);
}

/** Active scenario for a project (falls back to its base case). */
export function useActiveScenario(projectId: string | undefined) {
  const scenarios = useProjectScenarios(projectId);
  const activeId = useApp((s) => (projectId ? s.active[projectId] : undefined));
  return scenarios.find((x) => x.id === activeId) ?? scenarios.find((x) => x.isBase) ?? scenarios[0];
}

export function useResult(project: Project | undefined, sc: Pick<Scenario, "levers" | "overrides"> | undefined) {
  return useMemo(() => (project && sc ? scenarioResult(project, sc) : undefined), [project, sc]);
}

export function useRole() {
  const role = useApp((s) => s.role);
  return role ? ROLE_BY_ID[role] : ROLE_BY_ID.director;
}
