"use client";

import { Glossed } from "@/components/kit/term";
import {
  Copy,
  GitCompareArrows,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Undo2,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { OverlayChart } from "@/components/charts/finance-charts";
import { Tornado, Waterfall } from "@/components/charts/viz";
import { Container } from "@/components/kit/container";
import { Delta, MetricValue } from "@/components/kit/kpi";
import { Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { LeverSlider } from "@/components/project/lever-slider";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Project, Scenario } from "@/lib/data/projects";
import { attribution, tornado } from "@/lib/analysis";
import { componentsOf } from "@/lib/changes";
import { runModel } from "@/lib/engine/model";
import { runSimpleModel } from "@/lib/engine/simple";
import { timeAgo } from "@/lib/format";
import { leverSummary } from "@/lib/insights";
import { countOverrides, leverHelp, LEVER_DEFS, ZERO_LEVERS, type LeverDef, type Levers } from "@/lib/levers";
import { fmtMetric, METRICS, type MetricKey } from "@/lib/metrics";
import type { RoleDef } from "@/lib/roles";
import { baseResult, scenarioAssumptions, scenarioResult } from "@/lib/results";
import { useApp } from "@/lib/store";
import { SCENARIO_TEMPLATES } from "@/lib/templates";
import { useUi } from "@/lib/ui";
import { cn } from "@/lib/utils";

const EMPTY_IDS: string[] = [];
const GROUP_ORDER: LeverDef["group"][] = ["Development", "Residential", "Hotel", "Office", "Financing"];

function ScenariosPage() {
  const { project, scenarios, active, base, role } = useProjectPage();
  const search = useSearchParams();
  const router = useRouter();
  const setActive = useApp((s) => s.setActive);
  const preferred = useApp((s) => (project ? s.preferred[project.id] : undefined));
  const setUi = useUi((s) => s.set);
  const sParam = search.get("s");
  useEffect(() => {
    if (project && sParam && sParam !== active?.id && scenarios.some((x) => x.id === sParam)) setActive(project.id, sParam);
  }, [sParam, project, active?.id, scenarios, setActive]);

  if (!project || !active || !base) return null;
  const selected = scenarios.find((s) => s.id === search.get("s")) ?? active;
  const select = (s: Scenario) => {
    setActive(project.id, s.id);
    router.replace(`/projects/${project.id}/scenarios?s=${s.id}`, { scroll: false });
  };
  const bm = baseResult(project).metrics;

  return (
    <Container className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        {/* Scenario list */}
        <aside className="min-w-0 space-y-3 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11.5px] font-semibold tracking-[0.14em] text-gold-deep uppercase">Scenario library</div>
              <div className="text-[13px] text-muted-foreground">{scenarios.length} scenarios · saved for this session</div>
            </div>
            {role.canManageScenarios && (
              <Button size="sm" onClick={() => setUi({ createScenario: { projectId: project.id } })} className="bg-gold text-navy-900 hover:bg-gold/85">
                <Plus /> New
              </Button>
            )}
          </div>
          <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin xl:mx-0 xl:block xl:space-y-2 xl:overflow-visible xl:px-0 xl:pb-0">
            {scenarios.map((s) => {
              const m = scenarioResult(project, s).metrics;
              const on = s.id === selected.id;
              return (
                <button
                  key={s.id}
                  onClick={() => select(s)}
                  className={cn(
                    "group relative w-[260px] shrink-0 snap-start overflow-hidden rounded-xl border bg-card p-3 text-left transition xl:w-full",
                    on ? "border-navy-800 shadow-[0_10px_30px_-18px_rgba(22,28,45,0.6)] ring-1 ring-navy-800" : "hover:border-gold/60",
                  )}
                >
                  <span className="absolute inset-y-0 left-0 w-1" style={{ background: s.color }} />
                  <div className="flex items-start gap-2.5 pl-1.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg text-[12px] font-bold text-white" style={{ background: s.color }}>
                      {s.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-navy-900">{s.name}</span>
                        {s.isBase && <Lock className="size-3 shrink-0 text-muted-foreground" />}
                        {preferred === s.id && <Star className="size-3.5 shrink-0 fill-gold text-gold" />}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">{s.isBase ? (project.engine === "corniche" ? "Workbook reference" : "Illustrative reference") : leverSummary(s.levers, s.overrides)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] font-semibold tabular">{fmtMetric(m.equityIrr, "pct")}</div>
                      {!s.isBase && <Delta value={m.equityIrr - bm.equityIrr} format="pct" up size="xs" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          {role.canManageScenarios && (
            <button
              onClick={() => setUi({ createScenario: { projectId: project.id } })}
              className="hidden w-full items-center justify-center gap-2 rounded-xl border border-dashed py-3 text-[12.5px] font-medium text-muted-foreground transition hover:border-gold hover:text-navy-900 xl:flex"
            >
              <Plus className="size-4" /> Create scenario
            </button>
          )}
        </aside>

        <Builder key={selected.id} project={project} scenario={selected} base={base} role={role} onSelect={select} />
      </div>
    </Container>
  );
}

function Builder({
  project,
  scenario,
  base,
  role,
  onSelect,
}: {
  project: Project;
  scenario: Scenario;
  base: Scenario;
  role: RoleDef;
  onSelect: (s: Scenario) => void;
}) {
  const router = useRouter();
  const updateScenario = useApp((s) => s.updateScenario);
  const createScenario = useApp((s) => s.createScenario);
  const deleteScenario = useApp((s) => s.deleteScenario);
  const setCompare = useApp((s) => s.setCompare);
  const storedCompare = useApp((s) => s.compare[project.id]);
  const compareIds = storedCompare ?? EMPTY_IDS;
  const log = useApp((s) => s.log);
  const preferred = useApp((s) => s.preferred[project.id]);

  const [levers, setLevers] = useState<Levers>({ ...scenario.levers });
  const [overrides, setOverrides] = useState(scenario.overrides);
  const [name, setName] = useState(scenario.name);
  const [desc, setDesc] = useState(scenario.description);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [calc, setCalc] = useState<{ ms: number; at: number } | null>(null);
  const [calculating, setCalculating] = useState(false);

  const canEdit = role.canManageScenarios;
  const draft = useMemo(() => ({ levers, overrides }), [levers, overrides]);
  const deferred = useDeferredValue(draft);
  const r = scenarioResult(project, draft);
  const saved = scenarioResult(project, scenario);
  const baseRes = baseResult(project);
  const m = r.metrics;
  const bm = baseRes.metrics;
  const leversDirty = LEVER_DEFS.some((d) => levers[d.key] !== scenario.levers[d.key]);
  const overridesDirty = overrides !== scenario.overrides;
  const dirty = leversDirty || overridesDirty || name !== scenario.name || desc !== scenario.description;
  const overrideCount = countOverrides(overrides);
  const atBase = LEVER_DEFS.every((d) => levers[d.key] === 0) && overrideCount === 0;

  const torn = useMemo(() => tornado(project, deferred), [project, deferred]);
  const attr = useMemo(() => attribution(project, deferred), [project, deferred]);

  const hasHotel = project.baseAssumptions.hotel.keys > 0;
  const hasOffice = project.baseAssumptions.office.nla > 0;
  const hasResi = componentsOf(project).hasResi;
  const relevant = (d: LeverDef) =>
    !((d.group === "Hotel" && !hasHotel) || (d.group === "Office" && !hasOffice) || (d.group === "Residential" && !hasResi) || (d.key === "exitCapBps" && !hasHotel && !hasOffice));

  const setLever = (k: keyof Levers, v: number) => setLevers((l) => ({ ...l, [k]: v }));

  const recalc = () => {
    setCalculating(true);
    const a = scenarioAssumptions(project, draft);
    const t0 = performance.now();
    const res = project.engine === "corniche" ? runModel(a) : runSimpleModel(a);
    const ms = performance.now() - t0;
    setTimeout(() => {
      setCalculating(false);
      setCalc({ ms, at: Date.now() });
      toast.success("Recalculated", {
        description: `${res.months + 1} periods (Month 0 + ${res.months} months) · equity IRR ${fmtMetric(res.metrics.equityIrr, "pct")} · ${ms.toFixed(1)} ms`,
      });
    }, 550);
  };

  const save = () => {
    if (scenario.isBase) {
      setSaveAsName(name === scenario.name ? "Revised base case" : name);
      setSaveAsOpen(true);
      return;
    }
    updateScenario(scenario.id, { levers, overrides, name: name.trim() || scenario.name, description: desc });
    log({ kind: "scenario", what: `Saved scenario ${scenario.code} — ${name} (equity IRR ${fmtMetric(m.equityIrr, "pct")})`, projectId: project.id, scenarioId: scenario.id });
    toast.success(`Scenario ${scenario.code} saved`, { description: leverSummary(levers) });
  };

  const saveAsNew = () => {
    const description = scenario.isBase || !desc.trim() ? `Stress case built from ${scenario.code} — ${scenario.name}: ${leverSummary(levers, overrides)}.` : desc;
    const id = createScenario({ projectId: project.id, name: saveAsName.trim() || "New scenario", description, levers, overrides });
    setSaveAsOpen(false);
    toast.success("Saved as a new scenario", { description: "The base case remains locked." });
    router.replace(`/projects/${project.id}/scenarios?s=${id}`, { scroll: false });
  };

  const duplicate = () => {
    const id = createScenario({ projectId: project.id, name: `${name} (copy)`, description: scenario.isBase ? `Copy of ${scenario.code} — ${scenario.name}.` : desc, levers, overrides: structuredClone(overrides) });
    toast.success("Scenario duplicated", { description: `${name} (copy)` });
    router.replace(`/projects/${project.id}/scenarios?s=${id}`, { scroll: false });
  };

  const reset = () => {
    const n = countOverrides(overrides);
    setLevers({ ...ZERO_LEVERS });
    setOverrides({});
    toast("Reset to base case", { description: `${n ? `Levers and ${n} detailed edit${n > 1 ? "s" : ""} cleared` : "Levers cleared"} — save to keep, or discard to undo.` });
  };

  const discard = () => {
    setLevers({ ...scenario.levers });
    setOverrides(scenario.overrides);
    setName(scenario.name);
    setDesc(scenario.description);
  };

  const compare = () => {
    if (dirty && !scenario.isBase && canEdit) save();
    const ids = [base.id, scenario.id, ...compareIds.filter((x) => x !== base.id && x !== scenario.id)].slice(0, 4);
    setCompare(project.id, [...new Set(ids)]);
    router.push(`/projects/${project.id}/compare`);
  };

  const remove = () => {
    deleteScenario(scenario.id);
    setConfirmDelete(false);
    toast.success(`Scenario ${scenario.code} deleted`);
    onSelect(base);
  };

  const applyTemplate = (l: Levers, label: string) => {
    setLevers({ ...l });
    toast(`Applied “${label}”`, { description: "Results updated — save to keep." });
  };

  const resultKeys: MetricKey[] = ["projectIrr", "npv", "moic", "peakDebt", "paybackMonth", "totalDevelopmentCost", "netProfit", "loanToCost"];

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg text-[13px] font-bold text-white" style={{ background: scenario.color }}>
                {scenario.code}
              </span>
              {scenario.isBase ? (
                <span className="flex items-center gap-1 rounded-full bg-navy-800/[0.07] px-2.5 py-0.5 text-[11px] font-semibold text-navy-800">
                  <Lock className="size-3" /> Base case · locked
                </span>
              ) : (
                <Provenance kind={scenario.illustrativeExample ? "illustrative" : "user"} detail={scenario.illustrativeExample ? "Illustrative stress scenario created for the demo — assumptions are hypothetical." : undefined} />
              )}
              {preferred === scenario.id && (
                <span className="flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-gold-deep">
                  <Star className="size-3 fill-gold-deep" /> Preferred
                </span>
              )}
              {overrideCount > 0 && (
                <Link href={`/projects/${project.id}/model`} className="rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-semibold text-[#3f6f69] hover:underline">
                  +{overrideCount} detailed edit{overrideCount > 1 ? "s" : ""}
                </Link>
              )}
              <span className="text-[11.5px] text-muted-foreground">
                by {scenario.author} · updated {timeAgo(scenario.updatedAt)}
              </span>
            </div>
            {canEdit && !scenario.isBase ? (
              <>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-md bg-transparent text-[24px] font-semibold tracking-tight text-navy-900 outline-none hover:bg-muted/50 focus:bg-muted/60 focus:px-2"
                  aria-label="Scenario name"
                />
                <Textarea
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  rows={1}
                  className="min-h-0 resize-none border-transparent bg-transparent px-0 text-[13px] text-muted-foreground shadow-none hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:px-2"
                  placeholder="Describe what this scenario tests…"
                />
              </>
            ) : (
              <>
                <h1 className="text-[24px] font-semibold tracking-tight text-navy-900">{scenario.name}</h1>
                <p className="text-[13px] text-muted-foreground">{scenario.description}</p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={recalc} disabled={calculating}>
              <RefreshCw className={cn(calculating && "animate-spin")} /> Recalculate
            </Button>
            {canEdit && (
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={duplicate} aria-label="Duplicate">
                      <Copy />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Duplicate scenario</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" onClick={reset} aria-label="Reset to base" disabled={atBase}>
                      <RotateCcw />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Reset to base case (levers and detailed edits)</TooltipContent>
                </Tooltip>
                {!scenario.isBase && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline" size="icon" onClick={() => setConfirmDelete(true)} aria-label="Delete" className="hover:text-negative">
                        <Trash2 />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete scenario</TooltipContent>
                  </Tooltip>
                )}
              </>
            )}
            <Button variant="outline" onClick={compare}>
              <GitCompareArrows /> Compare
            </Button>
            {canEdit && (
              <Button onClick={save} disabled={!dirty} className="bg-navy-800 text-white hover:bg-navy-700">
                <Save /> {scenario.isBase ? "Save as new" : "Save"}
              </Button>
            )}
          </div>
        </div>
      </div>

      {dirty && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="sticky top-[72px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/60 bg-gold-soft/90 px-4 py-2.5 text-[13px] shadow-lg backdrop-blur"
        >
          <span className="flex items-center gap-2 font-medium text-navy-900">
            <span className="size-2 animate-pulse rounded-full bg-gold-deep" />
            Unsaved changes — results below are a live preview. Equity IRR {fmtMetric(saved.metrics.equityIrr, "pct")} → <strong>{fmtMetric(m.equityIrr, "pct")}</strong>
          </span>
          <span className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={discard}>
              <Undo2 /> Discard
            </Button>
            {canEdit && (
              <Button size="sm" onClick={save} className="bg-navy-800 text-white hover:bg-navy-700">
                <Save /> {scenario.isBase ? "Save as new scenario" : "Save changes"}
              </Button>
            )}
          </span>
        </motion.div>
      )}

      {!canEdit && (
        <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-[13px] text-muted-foreground">
          <Lock className="size-4" /> {role.title}: read-only. You can explore levers to preview impact, but changes cannot be saved.
        </div>
      )}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Levers */}
        <div className="min-w-0 space-y-5">
          <Panel
            title="Scenario levers"
            description="Drag to stress the case — every move re-runs the full monthly model."
            badge={<Provenance kind="calculated" />}
            actions={<span className="hidden items-center gap-1.5 text-[11.5px] text-muted-foreground md:flex"><SlidersHorizontal className="size-3.5" /> {LEVER_DEFS.filter((d) => levers[d.key] !== 0).length} active</span>}
          >
            <div className="mb-5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                <Sparkles className="size-3.5 text-gold-deep" /> Quick templates
              </div>
              <div className="flex flex-wrap gap-2">
                {SCENARIO_TEMPLATES.filter((t) => LEVER_DEFS.every((d) => t.levers[d.key] === 0 || relevant(d))).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => applyTemplate(t.levers, t.name)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[12px] font-medium transition hover:border-gold hover:bg-gold-soft/40",
                      t.tone === "up" && "border-positive/30 text-positive",
                    )}
                    title={t.description}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
              {GROUP_ORDER.map((g) => {
                // Only the levers that apply to this project's components are shown.
                const defs = LEVER_DEFS.filter((d) => d.group === g && relevant(d));
                if (!defs.length) return null;
                return (
                  <div key={g} className="space-y-4 rounded-xl border border-border/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-semibold tracking-[0.12em] text-gold-deep uppercase">{g}</span>
                    </div>
                    {defs.map((d) => (
                      <LeverSlider key={d.key} def={d} help={leverHelp(d, project.baseAssumptions)} value={levers[d.key]} saved={scenario.levers[d.key]} onChange={(v) => setLever(d.key, v)} />
                    ))}
                  </div>
                );
              })}
            </div>
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Why it moved" description="Equity IRR bridge from the base case, lever by lever" badge={<Provenance kind="calculated" />}>
              {attr.steps.length === 0 ? (
                <div className="grid h-52 place-items-center text-center text-[13px] text-muted-foreground">
                  No changes from the base case yet.
                  <br />
                  Move a lever or apply a template.
                </div>
              ) : (
                <Waterfall base={attr.base} final={attr.final} steps={attr.steps} baseLabel="Base" finalLabel={`Scenario ${scenario.code}`} />
              )}
            </Panel>
            <Panel title="Sensitivity" description="Equity IRR under ±10% shocks around this scenario">
              <Tornado rows={torn.slice(0, 6)} base={deferred === draft ? m.equityIrr : scenarioResult(project, deferred).metrics.equityIrr} compact />
            </Panel>
          </div>
        </div>

        {/* Results */}
        <aside className="space-y-4 2xl:sticky 2xl:top-20 2xl:self-start">
          <div className={cn("relative overflow-hidden rounded-2xl bg-navy-900 p-5 text-white shadow-xl", calculating && "ai-shimmer")}>
            <div className="pointer-events-none absolute inset-0 arch-grid opacity-30" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-[0.16em] text-gold uppercase"><Glossed text="Equity IRR" /></span>
                <Provenance kind="calculated" className="bg-white/10 text-white ring-white/20" />
              </div>
              <div className="mt-2 text-[46px] leading-none font-semibold tracking-tight text-gold">
                <MetricValue value={m.equityIrr} format="pct" />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {!scenario.isBase || leversDirty ? <Delta value={m.equityIrr - bm.equityIrr} format="pct" up label="vs base" dark /> : <span className="text-[12px] text-white/50">{project.engine === "corniche" ? "Workbook base case" : "Base case (illustrative)"}</span>}
                {dirty && <Delta value={m.equityIrr - saved.metrics.equityIrr} format="pct" up label="vs saved" dark />}
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-gold-soft to-amber-brand"
                  animate={{ width: `${Math.max(2, Math.min(100, (m.equityIrr / 0.25) * 100))}%` }}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-white/40">
                <span>0%</span>
                <span>Hurdle {fmtMetric(project.baseAssumptions.financing.hurdleRate, "pct", 0)}</span>
                <span>25%</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {resultKeys.map((k) => {
              const def = METRICS[k];
              return (
                <div key={k} className="rounded-xl border bg-card p-3">
                  <div className="truncate text-[10.5px] font-medium tracking-wide text-muted-foreground uppercase"><Glossed text={def.short ?? def.label} /></div>
                  <div className="mt-1 text-[18px] font-semibold text-navy-900">
                    <MetricValue value={m[k]} format={def.format} />
                  </div>
                  <div className="mt-1 min-h-[18px]">{(!scenario.isBase || leversDirty) && <Delta value={m[k] - bm[k]} format={def.format} up={def.up} size="xs" />}</div>
                </div>
              );
            })}
          </div>

          <Panel title="Investor cash flow" description="Cumulative, vs base case" bodyClassName="p-3">
            <OverlayChart
              height={180}
              metric="cum"
              series={[
                { id: "draft", label: `Scenario ${scenario.code}`, color: scenario.isBase ? "#dbb357" : scenario.color, r },
                ...(scenario.isBase && !leversDirty ? [] : [{ id: "base", label: "Base case", color: "#1f284b", r: baseRes }]),
              ]}
            />
          </Panel>

          <div className="rounded-xl border border-dashed px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
            {calc ? (
              <>
                Last full recalculation: <span className="font-semibold text-navy-900">{calc.ms.toFixed(1)} ms</span> for {r.months + 1} periods (Month 0 + {r.months} monthly periods) and 47 cash-flow lines.
              </>
            ) : (
              <>Results update instantly as you move levers. Use Recalculate to run and time a full model pass.</>
            )}{" "}
            <Link className="font-medium text-navy-900 underline-offset-2 hover:underline" href={`/projects/${project.id}/model`}>
              Edit detailed assumptions →
            </Link>
          </div>

        </aside>
      </div>

      <Dialog open={saveAsOpen} onOpenChange={setSaveAsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as new scenario</DialogTitle>
            <DialogDescription>The base case is locked as the reference. Your lever settings will be saved as a new scenario.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="sa-name">Scenario name</Label>
            <Input id="sa-name" value={saveAsName} onChange={(e) => setSaveAsName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveAsNew()} autoFocus />
            <p className="text-[12px] text-muted-foreground">{leverSummary(levers)}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveAsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveAsNew} className="bg-gold text-navy-900 hover:bg-gold/85">
              Save scenario
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete scenario {scenario.code}?</DialogTitle>
            <DialogDescription>“{scenario.name}” will be removed from this session. This cannot be undone (use Reset demo data to restore seeded scenarios).</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove}>
              <Trash2 /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ScenariosPage />
    </Suspense>
  );
}
