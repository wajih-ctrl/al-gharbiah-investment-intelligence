"use client";

import { Glossed } from "@/components/kit/term";
import { Check, FileText, Plus, Sparkles, Star, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AnswerView, Thinking } from "@/components/ai/answer-view";
import { AnnualOverlayChart, OverlayChart } from "@/components/charts/finance-charts";
import { RankBars } from "@/components/charts/viz";
import { Container } from "@/components/kit/container";
import { MetricValue } from "@/components/kit/kpi";
import { PageHeader, Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { riskRegister } from "@/lib/analysis";
import type { Scenario } from "@/lib/data/projects";
import { ask, leverSummary, type Answer } from "@/lib/insights";
import { fieldChanges, irrelevantMetric, relevantFields } from "@/lib/changes";
import { getValue } from "@/lib/fields";
import { COMPARE_ROWS, fmtDelta, fmtMetric, METRICS, tone } from "@/lib/metrics";
import { scenarioResult } from "@/lib/results";
import { annualCashflow } from "@/lib/series";
import { fieldDisplay, sar } from "@/lib/format";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function ComparePage() {
  const { project, scenarios, base, active, role } = useProjectPage();
  const stored = useApp((s) => (project ? s.compare[project.id] : undefined));
  const setCompare = useApp((s) => s.setCompare);
  const preferred = useApp((s) => (project ? s.preferred[project.id] : undefined));
  const setPreferred = useApp((s) => s.setPreferred);
  const [view, setView] = useState<"both" | "abs" | "pct">("both");
  const [refId, setRefId] = useState<string | undefined>(undefined);
  const [explain, setExplain] = useState<Answer | null>(null);
  const [thinking, setThinking] = useState(false);

  const ids = useMemo(() => {
    const valid = (stored ?? []).filter((id) => scenarios.some((s) => s.id === id));
    if (valid.length >= 2) return valid;
    return scenarios.slice(0, Math.min(4, scenarios.length)).map((s) => s.id);
  }, [stored, scenarios]);

  // Opening the page always brings in the base case and the active (e.g. newly created) scenario.
  useEffect(() => {
    if (!project || !base || !active) return;
    const want = [base.id, ...(active.id !== base.id ? [active.id] : [])];
    if (want.every((id) => ids.includes(id))) return;
    const rest = ids.filter((id) => !want.includes(id));
    setCompare(project.id, [...want, ...rest].slice(0, 4));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, base?.id, active?.id]);

  useEffect(() => {
    if (!thinking) return;
    const t = setTimeout(() => setThinking(false), 1400);
    return () => clearTimeout(t);
  }, [thinking]);

  if (!project || !base) return null;
  const selected = ids.map((id) => scenarios.find((s) => s.id === id)!).filter(Boolean);
  const ref = selected.find((s) => s.id === refId) ?? selected.find((s) => s.isBase) ?? selected[0];
  const res = Object.fromEntries(selected.map((s) => [s.id, scenarioResult(project, s)]));
  const others = selected.filter((s) => s.id !== ref.id);

  const toggle = (s: Scenario) => {
    const on = ids.includes(s.id);
    if (on && ids.length <= 2) {
      toast("Keep at least two scenarios to compare");
      return;
    }
    if (!on && ids.length >= 4) {
      toast("Compare up to four scenarios at a time", { description: "Remove one first." });
      return;
    }
    setCompare(project.id, on ? ids.filter((x) => x !== s.id) : [...ids, s.id]);
  };

  const openExplain = (s: Scenario) => {
    const other = s.id === ref.id ? (others[0] ?? base) : ref;
    setExplain(ask({ project, scenarios, focus: s }, "explain", { a: s.id, b: other.id }));
    setThinking(true);
  };

  const choose = (s: Scenario) => {
    setPreferred(project.id, s.id);
    toast.success(`Scenario ${s.code} selected as preferred`, { description: "It will be used as the default case for the investment summary." });
  };

  const best = (k: (typeof COMPARE_ROWS)[number]["keys"][number]) => {
    const def = METRICS[k];
    const vals = selected.map((s) => ({ id: s.id, v: res[s.id].metrics[k] })).filter((x) => isFinite(x.v));
    if (!vals.length) return undefined;
    const spread = Math.max(...vals.map((x) => x.v)) - Math.min(...vals.map((x) => x.v));
    if (spread < 1e-9) return undefined;
    return vals.reduce((a, b) => ((def.up ? b.v > a.v : b.v < a.v) ? b : a)).id;
  };

  const changedSel = selected.filter((s) => !s.isBase);
  const changeMap = Object.fromEntries(changedSel.map((s) => [s.id, Object.fromEntries(fieldChanges(project, s).map((c) => [c.id, c]))]));
  const changeRows = relevantFields(project).filter((f) => changedSel.some((s) => changeMap[s.id][`${f.group}.${f.key}`]));

  return (
    <Container className="space-y-6">
      <PageHeader
        eyebrow="Scenario comparison"
        title="Compare scenarios"
        description="Side-by-side returns, value and funding with absolute and percentage variances against a reference scenario."
        actions={
          <Button asChild variant="outline">
            <Link href={`/projects/${project.id}/reports`}>
              <FileText /> Generate investment summary
            </Link>
          </Button>
        }
      />

      {/* Selector */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
        <span className="px-2 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Scenarios</span>
        {scenarios.map((s) => {
          const on = ids.includes(s.id);
          return (
            <button
              key={s.id}
              onClick={() => toggle(s)}
              className={cn(
                "flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-[12.5px] font-medium transition",
                on ? "border-navy-800 bg-navy-900 text-white" : "bg-background text-navy-900 hover:border-gold",
              )}
            >
              <span className="grid size-6 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: s.color }}>
                {on ? <Check className="size-3.5" /> : s.code}
              </span>
              {s.name}
            </button>
          );
        })}
        <span className="ml-auto text-[11.5px] text-muted-foreground">{ids.length} of 4 selected</span>
      </div>

      {/* Scenario columns */}
      <div className={cn("grid gap-4", selected.length === 2 ? "md:grid-cols-2" : selected.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 xl:grid-cols-4")}>
        {selected.map((s) => {
          const m = res[s.id].metrics;
          const isRef = s.id === ref.id;
          const isPref = preferred === s.id;
          const d = m.equityIrr - res[ref.id].metrics.equityIrr;
          return (
            <div key={s.id} className={cn("relative overflow-hidden rounded-2xl border bg-card", isPref && "ring-2 ring-gold")}>
              <div className="h-1.5" style={{ background: s.color }} />
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="grid size-6 place-items-center rounded-md text-[11px] font-bold text-white" style={{ background: s.color }}>
                        {s.code}
                      </span>
                      <span className="truncate text-[14px] font-semibold text-navy-900">{s.name}</span>
                    </div>
                    <div className="mt-1 truncate text-[11.5px] text-muted-foreground">{s.isBase ? (project.engine === "corniche" ? "Workbook base case" : "Base case · illustrative") : leverSummary(s.levers, s.overrides)}</div>
                  </div>
                  {isPref ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10.5px] font-bold text-gold-deep">
                      <Star className="size-3 fill-gold-deep" /> Preferred
                    </span>
                  ) : isRef ? (
                    <span className="shrink-0 rounded-full bg-navy-800/[0.07] px-2 py-0.5 text-[10.5px] font-semibold text-navy-800">Reference</span>
                  ) : (
                    <button onClick={() => setRefId(s.id)} className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] text-muted-foreground hover:bg-muted">
                      Set as reference
                    </button>
                  )}
                </div>
                <div>
                  <div className="text-[10.5px] tracking-wide text-muted-foreground uppercase"><Glossed text="Equity IRR" /></div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[30px] font-semibold tracking-tight text-navy-900">
                      <MetricValue value={m.equityIrr} format="pct" />
                    </span>
                    {!isRef && <span className={cn("text-[12px] font-semibold tabular", d >= 0 ? "text-positive" : "text-negative")}>{fmtDelta(d, "pct")}</span>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[12px]">
                  <div>
                    <div className="text-muted-foreground"><Glossed text="NPV" /></div>
                    <div className="font-semibold tabular">{fmtMetric(m.npv, "sarM")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground"><Glossed text="MoIC" /></div>
                    <div className="font-semibold tabular">{fmtMetric(m.moic, "x")}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Peak debt</div>
                    <div className="font-semibold tabular">{fmtMetric(m.peakDebt, "sarM", 0)}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  {role.canSelectPreferred ? (
                    <Button size="sm" variant={isPref ? "secondary" : "outline"} className="flex-1" onClick={() => choose(s)} disabled={isPref}>
                      <Trophy /> {isPref ? "Selected" : "Select preferred"}
                    </Button>
                  ) : null}
                  <Button size="sm" className="flex-1 bg-navy-800 text-white hover:bg-navy-700" onClick={() => openExplain(s)}>
                    <Sparkles className="text-gold" /> AI explanation
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {!role.canSelectPreferred && <p className="-mt-2 text-[12px] text-muted-foreground">Only the Investment Director (or Administrator) can select the preferred scenario.</p>}

      {/* Variance table */}
      <Panel
        title="Variance analysis"
        description={`Against Scenario ${ref.code} — ${ref.name}. Best value in each row is marked ●.`}
        badge={<Provenance kind="calculated" />}
        actions={
          <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as typeof view)} variant="outline" size="sm">
            <ToggleGroupItem value="both">Abs + %</ToggleGroupItem>
            <ToggleGroupItem value="abs">Absolute</ToggleGroupItem>
            <ToggleGroupItem value="pct">%</ToggleGroupItem>
          </ToggleGroup>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[12.5px]">
            <thead>
              <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                <th className="sticky left-0 bg-muted/40 px-5 py-2.5 text-left font-medium">Metric</th>
                <th className="px-3 py-2.5 text-right font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: ref.color }} /> {ref.code} (ref)
                  </span>
                </th>
                {others.map((s) => (
                  <th key={s.id} className="px-3 py-2.5 text-right font-medium" colSpan={1}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full" style={{ background: s.color }} /> {s.code} · {s.name}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {COMPARE_ROWS.map((g) => (
              <tbody key={g.group}>
                <tr>
                  <td colSpan={2 + others.length} className="px-5 pt-4 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-gold-deep uppercase">
                    {g.group}
                  </td>
                </tr>
                {g.keys.filter((k) => !irrelevantMetric(project, k)).map((k) => {
                  const def = METRICS[k];
                  const rv = res[ref.id].metrics[k];
                  const b = best(k);
                  return (
                    <tr key={k} className="border-b border-border/60 hover:bg-muted/30">
                      <td className="sticky left-0 bg-card px-5 py-2 font-medium text-navy-900"><Glossed text={def.label} /></td>
                      <td className="px-3 py-2 text-right tabular">
                        {b === ref.id && <span className="mr-1 text-gold">●</span>}
                        {fmtMetric(rv, def.format)}
                      </td>
                      {others.map((s) => {
                        const v = res[s.id].metrics[k];
                        const dv = v - rv;
                        const t = tone(dv, def.up, def.format === "sarM" ? 5e4 : 1e-7);
                        const pctChg = Math.abs(rv) > 1e-9 ? dv / Math.abs(rv) : NaN;
                        return (
                          <td key={s.id} className="px-3 py-2 text-right tabular">
                            <div className="flex items-center justify-end gap-2">
                              {b === s.id && <span className="text-gold">●</span>}
                              <span className="font-semibold">{fmtMetric(v, def.format)}</span>
                            </div>
                            {t !== "flat" && (
                              <div className={cn("text-[11px] font-semibold", t === "pos" ? "text-positive" : "text-negative")}>
                                {view !== "pct" && fmtDelta(dv, def.format)}
                                {view === "both" && " · "}
                                {view !== "abs" && isFinite(pctChg) && `${pctChg >= 0 ? "+" : "−"}${Math.abs(pctChg * 100).toFixed(1)}%`}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            ))}

          </table>
        </div>
      </Panel>

      <Panel
        title="Assumption changes — original vs revised"
        description="Every assumption that differs from the base case, whether changed with a scenario lever or edited in the Financial Model."
        badge={<Provenance kind={project.engine === "corniche" ? "workbook" : "illustrative"} detail={project.engine === "corniche" ? "Original values are the workbook base case." : "Original values are illustrative placeholders."} />}
        bodyClassName="p-0"
      >
        {changedSel.length === 0 ? (
          <p className="px-5 py-4 text-[13px] text-muted-foreground">Only the base case is selected — add a scenario to see its assumption changes.</p>
        ) : changeRows.length === 0 ? (
          <p className="px-5 py-4 text-[13px] text-muted-foreground">The selected scenarios use base case assumptions throughout.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[12.5px]">
              <thead>
                <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                  <th className="sticky left-0 bg-muted/40 px-5 py-2.5 text-left font-medium">Assumption</th>
                  <th className="px-3 py-2.5 text-right font-medium">Original · base case</th>
                  {changedSel.map((s) => (
                    <th key={s.id} className="px-3 py-2.5 text-right font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: s.color }} /> {s.code} · revised
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {changeRows.map((f) => {
                  const id = `${f.group}.${f.key}`;
                  const b = getValue(project.baseAssumptions, f);
                  return (
                    <tr key={id} className="border-b border-border/60 hover:bg-muted/30">
                      <td className="sticky left-0 bg-card px-5 py-2">
                        <div className="font-medium text-navy-900">{f.label}</div>
                        <div className="text-[11px] text-muted-foreground capitalize">{f.group}</div>
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular">{fieldDisplay(b, f.format)}</td>
                      {changedSel.map((s) => {
                        const c = changeMap[s.id][id];
                        if (!c) return <td key={s.id} className="px-3 py-2 text-right text-[11.5px] text-muted-foreground">= base</td>;
                        const diff = f.format === "pct" ? `${c.value - b >= 0 ? "+" : "−"}${Math.abs((c.value - b) * 100).toFixed(2)} pts` : Math.abs(b) > 1e-9 ? `${c.value >= b ? "+" : "−"}${Math.abs(((c.value - b) / b) * 100).toFixed(1)}%` : "";
                        return (
                          <td key={s.id} className="px-3 py-2 text-right">
                            <div className="font-semibold text-navy-900 tabular">{fieldDisplay(c.value, f.format)}</div>
                            <div className="flex items-center justify-end gap-1.5 text-[10.5px]">
                              <span className="tabular text-muted-foreground">{diff}</span>
                              <span className={cn("rounded px-1 font-semibold", c.via === "edit" ? "bg-mint text-[#3f6f69]" : c.via === "both" ? "bg-gold-soft text-gold-deep" : "bg-navy-800/[0.07] text-navy-800")}>
                                {c.via === "edit" ? "edited" : c.via === "both" ? "edited + lever" : "lever"}
                              </span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Annual and cumulative cash flow" badge={<Provenance kind="calculated" />} description={`Net cash flow to investors by calendar year (SAR M) · variance against Scenario ${ref.code}`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[12.5px]">
            <thead>
              <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                <th className="px-5 py-2.5 text-left font-medium">Scenario</th>
                <th className="px-3 py-2.5 text-left font-medium" />
                {annualCashflow(res[ref.id]).map((a) => (
                  <th key={a.year} className="px-3 py-2.5 text-right font-medium">
                    {a.year}
                  </th>
                ))}
                <th className="px-5 py-2.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {selected.map((s) => {
                const rows = annualCashflow(res[s.id]);
                const refRows = annualCashflow(res[ref.id]);
                const total = rows.reduce((t, a) => t + a.investor, 0);
                const refTotal = refRows.reduce((t, a) => t + a.investor, 0);
                const cell = (v: number, rv: number, isRef: boolean) => (
                  <>
                    <div className={cn("tabular", v < 0 && "text-negative")}>{v < -5e4 ? "−" : ""}{Math.abs(v / 1e6).toLocaleString("en", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}</div>
                    {!isRef && Math.abs(v - rv) > 5e4 && <div className={cn("text-[10.5px] tabular", v - rv >= 0 ? "text-positive" : "text-negative")}>{v - rv >= 0 ? "+" : "−"}{Math.abs((v - rv) / 1e6).toFixed(1)}</div>}
                  </>
                );
                return [
                  <tr key={s.id + "n"} className="border-t">
                    <td rowSpan={2} className="px-5 py-2 align-top">
                      <span className="flex items-center gap-2">
                        <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                          {s.code}
                        </span>
                        <span className="font-semibold text-navy-900">{s.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">Net</td>
                    {rows.map((a, i) => (
                      <td key={a.year} className="px-3 py-2 text-right">
                        {cell(a.investor, refRows[i]?.investor ?? 0, s.id === ref.id)}
                      </td>
                    ))}
                    <td className="px-5 py-2 text-right font-semibold">{cell(total, refTotal, s.id === ref.id)}</td>
                  </tr>,
                  <tr key={s.id + "c"} className="border-b border-border/60 bg-muted/20">
                    <td className="px-3 py-2 text-muted-foreground">Cumulative</td>
                    {rows.map((a, i) => (
                      <td key={a.year} className="px-3 py-2 text-right">
                        {cell(a.cumInvestor, refRows[i]?.cumInvestor ?? 0, s.id === ref.id)}
                      </td>
                    ))}
                    <td className="px-5 py-2 text-right text-muted-foreground">{sar(total)}</td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Cash flow profile" description="All selected scenarios">
          <Tabs defaultValue="annual">
            <TabsList className="h-auto flex-wrap">
              <TabsTrigger value="annual">Annual net cash flow</TabsTrigger>
              <TabsTrigger value="cum">Cumulative investor cash flow</TabsTrigger>
              <TabsTrigger value="debt">Debt balance</TabsTrigger>
            </TabsList>
            <TabsContent value="annual" className="pt-3">
              <AnnualOverlayChart series={selected.map((s) => ({ id: s.id, label: `${s.code} · ${s.name}`, color: s.color, r: res[s.id] }))} />
            </TabsContent>
            <TabsContent value="cum" className="pt-3">
              <OverlayChart metric="cum" series={selected.map((s) => ({ id: s.id, label: `${s.code} · ${s.name}`, color: s.color, r: res[s.id] }))} />
            </TabsContent>
            <TabsContent value="debt" className="pt-3">
              <OverlayChart metric="debt" series={selected.map((s) => ({ id: s.id, label: `${s.code} · ${s.name}`, color: s.color, r: res[s.id] }))} />
            </TabsContent>
          </Tabs>
        </Panel>
        <Panel className="lg:col-span-2" title="Returns ranking" description="Equity IRR against the 12% incentive hurdle">
          <RankBars
            format="pct"
            reference={project.baseAssumptions.financing.hurdleRate}
            referenceLabel={`${fmtMetric(project.baseAssumptions.financing.hurdleRate, "pct", 0)} hurdle`}
            items={[...selected]
              .sort((a, b) => res[b.id].metrics.equityIrr - res[a.id].metrics.equityIrr)
              .map((s) => ({ label: `${s.code} · ${s.name}`, value: res[s.id].metrics.equityIrr, color: s.color, highlight: s.id === preferred, sub: `NPV ${fmtMetric(res[s.id].metrics.npv, "sarM")}` }))}
          />
          <div className="mt-5 space-y-2 border-t pt-4">
            <div className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Top risk by scenario</div>
            {selected.map((s) => {
              const top = riskRegister(res[s.id], res[base.id] ?? scenarioResult(project, base), project, s)[0];
              return (
                <div key={s.id} className="flex items-start gap-2 text-[12px]">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                    {s.code}
                  </span>
                  <span>
                    <span className="font-semibold text-navy-900">{top.title}</span> <span className="text-muted-foreground">· score {top.score}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      {preferred && scenarios.find((s) => s.id === preferred) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy-900 p-5 text-white">
          <div className="flex items-center gap-3">
            <Star className="size-6 fill-gold text-gold" />
            <div>
              <div className="text-[11px] tracking-[0.16em] text-gold uppercase">Preferred scenario</div>
              <div className="text-[16px] font-semibold">
                {scenarios.find((s) => s.id === preferred)!.code} — {scenarios.find((s) => s.id === preferred)!.name}
              </div>
            </div>
          </div>
          <Button asChild className="bg-gold text-navy-900 hover:bg-gold/90">
            <Link href={`/projects/${project.id}/reports?scenario=${preferred}`}>
              <FileText /> Generate investment summary
            </Link>
          </Button>
        </div>
      )}

      {scenarios.length < 3 && (
        <Link href={`/projects/${project.id}/scenarios`} className="flex items-center justify-center gap-2 rounded-2xl border border-dashed p-4 text-[13px] text-muted-foreground hover:border-gold">
          <Plus className="size-4" /> Create more scenarios to compare
        </Link>
      )}

      <Sheet open={!!explain} onOpenChange={(o) => !o && setExplain(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
          <SheetHeader className="border-b">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-gold-deep" /> AI explanation
            </SheetTitle>
            <SheetDescription>{explain?.question}</SheetDescription>
          </SheetHeader>
          <div className="p-4">
            {explain && (thinking ? <Thinking /> : <AnswerView answer={explain} compact extraActions={<Link href={`/projects/${project.id}/insights`} className="text-[12px] font-medium text-navy-900 hover:underline">Ask follow-ups →</Link>} />)}
          </div>
        </SheetContent>
      </Sheet>
    </Container>
  );
}
