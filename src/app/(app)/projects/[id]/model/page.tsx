"use client";

import { Glossed } from "@/components/kit/term";
import { Briefcase, Building2, Eye, Hotel, House, Info, Landmark, Lock, PencilLine, RotateCcw, Save, Undo2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { AnnualCashflowChart } from "@/components/charts/finance-charts";
import { Container } from "@/components/kit/container";
import { Delta, MetricValue } from "@/components/kit/kpi";
import { PageHeader, Panel } from "@/components/kit/page";
import { CellRef, Provenance } from "@/components/kit/provenance";
import { NumField } from "@/components/project/num-field";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AssumptionGroup, Assumptions } from "@/lib/engine/types";
import { FIELDS, GROUPS, OUTPUTS, getValue, type FieldDef } from "@/lib/fields";
import { relevantFields } from "@/lib/changes";
import { unitWords } from "@/lib/data/projects";
import { fieldDisplay, fromInput, inputSuffix, toInput } from "@/lib/format";
import { activeLevers, applyOverrides, countOverrides, removeLevers, ZERO_LEVERS, type DeepPartial } from "@/lib/levers";
import { COMPARE_ROWS, fmtMetric, METRICS, type MetricKey } from "@/lib/metrics";
import { canEditGroup } from "@/lib/roles";
import { compute, scenarioAssumptions } from "@/lib/results";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const GROUP_ICON = { development: Building2, residential: House, hotel: Hotel, office: Briefcase, financing: Landmark } as const;
type Draft = DeepPartial<Assumptions>;

function merge(a: Draft, b: Draft): Draft {
  const out: Draft = structuredClone(a ?? {});
  for (const g of Object.keys(b ?? {}) as AssumptionGroup[]) {
    out[g] = { ...(out[g] ?? {}), ...(b[g] ?? {}) } as never;
  }
  return out;
}

function ModelPage() {
  const { project, active, result, role, base } = useProjectPage();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const updateScenario = useApp((s) => s.updateScenario);
  const createScenario = useApp((s) => s.createScenario);
  const log = useApp((s) => s.log);
  const [draft, setDraft] = useState<Draft>({});
  const [editing, setEditing] = useState(false);
  const [impactOpen, setImpactOpen] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [draftFor, setDraftFor] = useState<string | undefined>(active?.id);

  // discard drafts when the active scenario changes
  if (active && draftFor !== active.id) {
    setDraftFor(active.id);
    setDraft({});
  }

  const projectFields = project ? relevantFields(project) : FIELDS;
  const groups = GROUPS.filter((g) => projectFields.some((f) => f.group === g.id));
  const groupParam = (search.get("group") as AssumptionGroup) || "development";
  const group = groups.some((g) => g.id === groupParam) ? groupParam : "development";

  const savedA = useMemo(() => (project && active ? scenarioAssumptions(project, active) : undefined), [project, active]);
  const draftA = useMemo(() => (savedA ? applyOverrides(savedA, draft) : undefined), [savedA, draft]);
  const draftRes = useMemo(() => (project && draftA ? compute(project.engine, draftA) : undefined), [project, draftA]);

  if (!project || !active || !result || !savedA || !draftA || !draftRes) return null;
  const isCorniche = project.engine === "corniche";
  const fields = projectFields.filter((f) => f.group === group);
  const words = unitWords(project);
  const label = (f: FieldDef) => (f.key === "unitSize" ? `Average ${words.one} size` : f.label);
  const blurb = (g: (typeof GROUPS)[number]) =>
    g.id === "residential"
      ? `${Math.round(result.metrics.units)} ${words.many} — off-plan & completed sales`
      : g.id === "hotel"
        ? `${Math.round(project.baseAssumptions.hotel.keys)} keys — occupancy, ADR, operating costs`
        : g.blurb;
  const sections = [...new Set(fields.map((f) => f.section))];
  const editableHere = canEditGroup(role, group);
  const dirty = countOverrides(draft);
  const savedEdits = countOverrides(active.overrides);
  const groupHasNoComponent = (group === "hotel" && project.baseAssumptions.hotel.keys <= 0) || (group === "office" && project.baseAssumptions.office.nla <= 0);

  const setField = (f: FieldDef, v: number) => {
    // a value equal to the saved one (at input precision) is not an edit
    const unchanged = savedA !== undefined && toInput(getValue(savedA, f), f.format) === toInput(v, f.format);
    setDraft((d) => {
      const g = { ...(d[f.group] ?? {}) } as Record<string, number>;
      if (unchanged) delete g[f.key];
      else g[f.key] = v;
      const next = { ...d, [f.group]: g };
      if (Object.keys(g).length === 0) delete next[f.group];
      return next;
    });
  };

  const draftCount = (g: AssumptionGroup) => Object.keys(draft[g] ?? {}).length;
  const savedCount = (g: AssumptionGroup) => Object.keys(active.overrides?.[g] ?? {}).length;

  const save = () => {
    if (!dirty) return;
    if (active.isBase) {
      setSaveName("Base case — revised assumptions");
      setSaveAsOpen(true);
      return;
    }
    updateScenario(active.id, { overrides: merge(active.overrides, removeLevers(draft, active.levers) as Draft) });
    log({ kind: "assumption", what: `Saved ${dirty} assumption change${dirty > 1 ? "s" : ""} to ${active.code} — ${active.name}`, projectId: project.id, scenarioId: active.id });
    toast.success(`Saved to Scenario ${active.code}`, { description: `${dirty} assumption change${dirty > 1 ? "s" : ""} · Equity IRR now ${fmtMetric(draftRes.metrics.equityIrr, "pct")}` });
    setDraft({});
    setEditing(false);
  };

  const saveAsNew = () => {
    const id = createScenario({
      projectId: project.id,
      name: saveName.trim() || "Revised assumptions",
      description: `Detailed assumption edits on top of ${active.code} — ${active.name}.`,
      levers: { ...active.levers },
      overrides: merge(active.overrides, removeLevers(draft, active.levers) as Draft),
    });
    toast.success("Saved as a new scenario", { description: "The base case stays locked as the reference." });
    setSaveAsOpen(false);
    setDraft({});
    setEditing(false);
    void id;
  };

  const resetDraft = () => {
    setDraft({});
    toast("Unsaved changes discarded");
  };

  const leverCount = activeLevers(active.levers).length;
  const clearSaved = () => {
    updateScenario(active.id, { overrides: {}, levers: { ...ZERO_LEVERS } });
    setDraft({});
    setResetOpen(false);
    log({ kind: "assumption", what: `Reset ${active.code} — ${active.name} to base case values`, projectId: project.id, scenarioId: active.id });
    toast.success(`Scenario ${active.code} reset to base`, { description: `Equity IRR back to ${fmtMetric(compute(project.engine, project.baseAssumptions).metrics.equityIrr, "pct")}.` });
  };

  const railKeys: MetricKey[] = ["equityIrr", "projectIrr", "npv", "moic", "totalDevelopmentCost", "peakDebt", "paybackMonth"];

  return (
    <Container className="space-y-6">
      <PageHeader
        eyebrow={<>Financial model · Scenario {active.code}</>}
        title="Financial model & assumptions"
        description={
          isCorniche
            ? "Every input of the Al Corniche workbook, grouped by area. Edit values to see the impact instantly — calculations use the validated monthly engine."
            : "Inputs of the simplified illustrative model. Figures are placeholders, not workbook outputs."
        }
        actions={
          !role.canEditAssumptions ? (
            <span className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-[12.5px] text-muted-foreground">
              <Lock className="size-4" /> Read-only for {role.title}
            </span>
          ) : editing ? (
            <>
              <Button variant="outline" onClick={resetDraft} disabled={!dirty}>
                <Undo2 /> Discard
              </Button>
              <Button variant="outline" onClick={() => setImpactOpen(true)}>
                <Eye /> View financial impact
              </Button>
              <Button onClick={save} disabled={!dirty} className="bg-navy-800 text-white hover:bg-navy-700">
                <Save /> {active.isBase ? "Save as new scenario" : `Save to ${active.code}`}
                {dirty > 0 && <span className="ml-1 rounded-full bg-gold px-1.5 text-[10.5px] font-bold text-navy-900">{dirty}</span>}
              </Button>
            </>
          ) : (
            <>
              {(savedEdits > 0 || leverCount > 0) && !active.isBase && role.canManageScenarios && (
                <Button variant="outline" onClick={() => setResetOpen(true)}>
                  <RotateCcw /> Reset to base values
                </Button>
              )}
              <Button variant="outline" onClick={() => setImpactOpen(true)}>
                <Eye /> View financial impact
              </Button>
              <Button onClick={() => setEditing(true)} className="bg-navy-800 text-white hover:bg-navy-700">
                <PencilLine /> Edit assumptions
              </Button>
            </>
          )
        }
      />

      {active.isBase && editing && (
        <div className="flex items-start gap-3 rounded-xl border border-gold/50 bg-gold-soft/40 px-4 py-3 text-[13px]">
          <Lock className="mt-0.5 size-4 shrink-0 text-gold-deep" />
          <span>
            <span className="font-semibold text-navy-900">The base case is locked as the {isCorniche ? "workbook" : "illustrative"} reference.</span> Your edits are previewed live and will be saved as a new scenario.
          </span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[230px_minmax(0,1fr)_300px]">
        {/* Group navigation */}
        <nav className="flex gap-2 overflow-x-auto xl:flex-col xl:overflow-visible">
          {groups.map((g) => {
            const Icon = GROUP_ICON[g.id];
            const on = g.id === group;
            const dc = draftCount(g.id);
            const sc = savedCount(g.id);
            return (
              <button
                key={g.id}
                onClick={() => router.replace(`${pathname}?group=${g.id}`, { scroll: false })}
                className={cn(
                  "flex min-w-[180px] items-start gap-3 rounded-xl border p-3 text-left transition xl:min-w-0",
                  on ? "border-navy-800 bg-navy-900 text-white shadow-lg" : "bg-card hover:border-gold/50",
                )}
              >
                <Icon className={cn("mt-0.5 size-[18px] shrink-0", on ? "text-gold" : "text-navy-800/60")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold">{g.label}</span>
                    {dc > 0 ? (
                      <span className="rounded-full bg-gold px-1.5 text-[10.5px] font-bold text-navy-900">{dc}</span>
                    ) : sc > 0 ? (
                      <span className={cn("rounded-full px-1.5 text-[10.5px] font-bold", on ? "bg-white/15" : "bg-muted text-muted-foreground")}>{sc} saved</span>
                    ) : null}
                  </span>
                  <span className={cn("mt-0.5 block text-[11.5px] leading-snug", on ? "text-white/55" : "text-muted-foreground")}>
                    {blurb(g)}
                  </span>
                  {!canEditGroup(role, g.id) && role.canEditAssumptions && (
                    <span className={cn("mt-1 flex items-center gap-1 text-[10.5px]", on ? "text-white/50" : "text-muted-foreground")}>
                      <Lock className="size-3" /> View only
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Fields */}
        <div className="min-w-0 space-y-5">
          {groupHasNoComponent && (
            <div className="rounded-xl border border-dashed bg-card px-4 py-3 text-[13px] text-muted-foreground">
              {project.name} has no {group} component in its current configuration — these inputs have no effect on results.
            </div>
          )}
          {sections.map((sec) => (
            <Panel key={sec} title={sec} bodyClassName="p-0">
              <div className="divide-y">
                {fields
                  .filter((f) => f.section === sec)
                  .map((f) => {
                    const baseV = getValue(project.baseAssumptions, f);
                    const savedV = getValue(savedA, f);
                    const v = getValue(draftA, f);
                    const changedDraft = (draft[f.group] as Record<string, number> | undefined)?.[f.key] !== undefined && Math.abs(v - savedV) > 1e-12;
                    const diffBase = Math.abs(v - baseV) > Math.max(1e-9, Math.abs(baseV) * 1e-9);
                    const canEdit = editing && editableHere;
                    return (
                      <div key={f.key} className={cn("grid items-center gap-3 px-5 py-3 md:grid-cols-[minmax(0,1fr)_200px_150px]", changedDraft && "bg-gold-soft/20")}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-medium text-navy-900">{label(f)}</span>
                            {f.help && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Info className="size-3.5 cursor-help text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-64 text-xs">{f.help}</TooltipContent>
                              </Tooltip>
                            )}
                            {isCorniche ? <CellRef cell={f.cell} /> : <Provenance kind={project.dataSource === "user" ? "user" : "illustrative"} compact />}
                          </div>
                          {diffBase && (
                            <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                              Base {fieldDisplay(baseV, f.format)} {!changedDraft && Math.abs(savedV - baseV) > 1e-12 && <span className="text-gold-deep">· changed in scenario {active.code}</span>}
                            </div>
                          )}
                        </div>
                        <div>
                          {canEdit ? (
                            <NumField
                              value={toInput(v, f.format)}
                              step={f.format === "pct" ? f.step * 100 : f.step}
                              min={f.format === "pct" ? f.min * 100 : f.min}
                              max={f.format === "pct" ? f.max * 100 : f.max}
                              suffix={inputSuffix(f.format)}
                              changed={changedDraft}
                              onCommit={(x) => setField(f, fromInput(x, f.format))}
                            />
                          ) : (
                            <div className="flex h-9 items-center justify-end rounded-lg bg-muted/50 px-3 text-[13px] font-semibold tabular">{fieldDisplay(v, f.format)}</div>
                          )}
                        </div>
                        <div className="flex justify-end">
                          {diffBase ? (
                            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold tabular", v > baseV ? "bg-navy-800/[0.07] text-navy-800" : "bg-gold-soft text-gold-deep")}>
                              {v > baseV ? "+" : "−"}
                              {f.format === "pct" ? `${(Math.abs(v - baseV) * 100).toFixed(2)} pts` : `${((Math.abs(v - baseV) / Math.max(1e-9, Math.abs(baseV))) * 100).toFixed(1)}%`} vs base
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">= base</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </Panel>
          ))}
          {editing && !editableHere && role.canEditAssumptions && (
            <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-[13px] text-muted-foreground">
              <Lock className="size-4" /> {role.title} can edit Development assumptions only.
            </div>
          )}
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            Values shown include this scenario&apos;s levers (e.g. construction +10%), which are applied on top of the values typed here. Inputs that do not apply to a {project.type.toLowerCase()} project are hidden.
          </p>
        </div>

        {/* Impact rail */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="overflow-hidden rounded-2xl bg-navy-900 text-white shadow-xl">
            <div className="border-b border-white/10 px-5 py-4">
              <div className="text-[11px] font-semibold tracking-[0.16em] text-gold uppercase">Live impact</div>
              <div className="mt-0.5 text-[12px] text-white/55">{dirty ? `${dirty} unsaved change${dirty > 1 ? "s" : ""} vs saved scenario ${active.code}` : `Scenario ${active.code} · saved values`}</div>
            </div>
            <div className="space-y-3 px-5 py-4">
              {railKeys.map((k) => {
                const def = METRICS[k];
                const v = draftRes.metrics[k];
                const sv = result.metrics[k];
                return (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-white/60"><Glossed text={def.short ?? def.label} /></span>
                    <span className="flex items-center gap-2">
                      {dirty > 0 && Math.abs(v - sv) > 1e-9 && <Delta value={v - sv} format={def.format} up={def.up} size="xs" dark />}
                      <span className="text-[15px] font-semibold">
                        <MetricValue value={v} format={def.format} />
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-white/10 bg-white/[0.03] px-5 py-4">
              <div className="mb-2 text-[11px] font-semibold tracking-wide text-white/50 uppercase">{GROUPS.find((g) => g.id === group)?.label} outputs</div>
              <div className="space-y-2">
                {OUTPUTS.filter((o) => o.group === group).map((o) => (
                  <div key={o.label} className="flex justify-between text-[12.5px]">
                    <span className="text-white/60">{o.metric === "units" ? words.many.replace(/^./, (c) => c.toUpperCase()) : o.label}</span>
                    <span className="font-semibold tabular">{fmtMetric(draftRes.metrics[o.metric], o.format === "num" ? "num" : o.format === "x" ? "x" : o.format === "months" ? "month" : o.format)}</span>
                  </div>
                ))}
              </div>
            </div>
            <button onClick={() => setImpactOpen(true)} className="flex w-full items-center justify-center gap-2 bg-gold py-3 text-[13px] font-semibold text-navy-900 transition hover:bg-gold/90">
              <Eye className="size-4" /> View full financial impact
            </button>
          </div>
          {base && !active.isBase && (
            <div className="mt-3 flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-[12px] text-muted-foreground">
              <span>Equity IRR vs base case</span>
              <Delta value={draftRes.metrics.equityIrr - compute(project.engine, project.baseAssumptions).metrics.equityIrr} format="pct" up size="xs" />
            </div>
          )}
        </aside>
      </div>

      {/* Impact sheet */}
      <Sheet open={impactOpen} onOpenChange={setImpactOpen}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
          <SheetHeader className="border-b">
            <SheetTitle>Financial impact</SheetTitle>
            <SheetDescription>
              {dirty ? `Unsaved edits compared with saved Scenario ${active.code} — ${active.name}.` : `Scenario ${active.code} — ${active.name} compared with the base case.`}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-6 p-5">
            {(() => {
              const ref = dirty ? result : compute(project.engine, project.baseAssumptions);
              return (
                <>
                  <table className="w-full text-[12.5px]">
                    <thead className="text-[10.5px] tracking-wide text-muted-foreground uppercase">
                      <tr className="border-b">
                        <th className="py-2 text-left font-medium">Metric</th>
                        <th className="py-2 text-right font-medium">{dirty ? `Saved ${active.code}` : "Base"}</th>
                        <th className="py-2 text-right font-medium">{dirty ? "With edits" : `Scenario ${active.code}`}</th>
                        <th className="py-2 text-right font-medium">Change</th>
                      </tr>
                    </thead>
                    {COMPARE_ROWS.map((g) => (
                      <tbody key={g.group}>
                        <tr>
                          <td colSpan={4} className="pt-4 pb-1 text-[11px] font-semibold tracking-wide text-gold-deep uppercase">
                            {g.group}
                          </td>
                        </tr>
                        {g.keys.map((k) => {
                          const def = METRICS[k];
                          const a0 = ref.metrics[k];
                          const a1 = draftRes.metrics[k];
                          return (
                            <tr key={k} className="border-b border-border/60">
                              <td className="py-1.5"><Glossed text={def.label} /></td>
                              <td className="py-1.5 text-right tabular text-muted-foreground">{fmtMetric(a0, def.format)}</td>
                              <td className="py-1.5 text-right font-semibold tabular">{fmtMetric(a1, def.format)}</td>
                              <td className="py-1.5 text-right">
                                <Delta value={a1 - a0} format={def.format} up={def.up} size="xs" />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    ))}
                  </table>
                  <div>
                    <div className="mb-2 text-[13px] font-semibold text-navy-900">Annual cash flow {dirty ? "with edits" : ""}</div>
                    <AnnualCashflowChart r={draftRes} />
                  </div>
                </>
              );
            })()}
          </div>
        </SheetContent>
      </Sheet>

      {/* Save as new scenario */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Scenario {active.code} to the base case?</DialogTitle>
            <DialogDescription>
              This removes {savedEdits > 0 ? `${savedEdits} detailed assumption edit${savedEdits > 1 ? "s" : ""}` : "no detailed edits"}
              {leverCount > 0 ? ` and ${leverCount} lever adjustment${leverCount > 1 ? "s" : ""}` : ""}, so “{active.name}” matches the {isCorniche ? "workbook" : "illustrative"} base case. Duplicate the scenario first if you want to keep a copy.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button onClick={clearSaved}>
              <RotateCcw /> Reset to base
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={saveAsOpen} onOpenChange={setSaveAsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as new scenario</DialogTitle>
            <DialogDescription>The base case is locked as the reference. Your {dirty} change{dirty > 1 ? "s" : ""} will be saved as a new scenario.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="save-name">Scenario name</Label>
            <Input id="save-name" value={saveName} onChange={(e) => setSaveName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveAsNew()} autoFocus />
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
    </Container>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ModelPage />
    </Suspense>
  );
}
