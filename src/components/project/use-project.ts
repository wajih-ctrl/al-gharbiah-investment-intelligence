"use client";

import { useParams } from "next/navigation";
import { useMemo } from "react";
import { baseResult, scenarioResult, useActiveScenario, useProject, useProjectScenarios, useRole } from "@/lib/results";

/** Everything a project page needs: project, scenarios, active scenario and live results. */
export function useProjectPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const project = useProject(id);
  const scenarios = useProjectScenarios(id);
  const active = useActiveScenario(id);
  const base = scenarios.find((s) => s.isBase) ?? scenarios[0];
  const role = useRole();
  const result = useMemo(() => (project && active ? scenarioResult(project, active) : undefined), [project, active]);
  const baseRes = useMemo(() => (project ? baseResult(project) : undefined), [project]);
  return { id, project, scenarios, active, base, result, baseRes, role };
}
