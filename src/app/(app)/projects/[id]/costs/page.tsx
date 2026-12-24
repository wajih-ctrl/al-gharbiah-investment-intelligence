"use client";

import { Briefcase, Hotel, House } from "lucide-react";
import { motion } from "motion/react";
import { CostPhasingChart, RevenueTimelineChart } from "@/components/charts/finance-charts";
import { Container } from "@/components/kit/container";
import { Delta, KpiStrip } from "@/components/kit/kpi";
import { PageHeader, Panel } from "@/components/kit/page";
import { CellRef, Provenance } from "@/components/kit/provenance";
import { ScenarioBasis } from "@/components/project/scenario-basis";
import { useProjectPage } from "@/components/project/use-project";
import { num, pct, sar } from "@/lib/format";
import { scenarioAssumptions } from "@/lib/results";
import { costBuildUp } from "@/lib/series";
import { cn } from "@/lib/utils";
import { componentsOf, irrelevantMetric } from "@/lib/changes";
import { unitWords } from "@/lib/data/projects";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const COMP_ICON = { Residential: House, Hotel: Hotel, Offices: Briefcase } as const;

export default function CostsPage() {
  const { project, active, result, baseRes } = useProjectPage();
  if (!project || !active || !result || !baseRes) return null;
  const a = scenarioAssumptions(project, active);
  const m = result.metrics;
  const gfa = a.development.gfa;
  const lines = costBuildUp(result, gfa, a.financing.alGharbiahEquity + a.financing.otherInvestorEquity);
  const baseLines = Object.fromEntries(costBuildUp(baseRes, project.baseAssumptions.development.gfa).map((l) => [l.key, l.value]));
  const tdc = lines.reduce((x, y) => x + y.value, 0);
  const maxLine = Math.max(...lines.map((l) => l.value));
  const groups = ["Land", "Hard cost", "Soft cost"] as const;
  const showDelta = !active.isBase;
  const isCorniche = project.engine === "corniche";
  const comps = componentsOf(project);

  // residential price path
  const r = a.residential;
  const p1 = r.offPlanPrice;
  const p2 = p1 * (1 + r.offPlanEscY2);
  const p3 = p2 * (1 + r.offPlanEscY3);
  const q1 = p3 * (1 + r.postDevPremium);
  const q2 = q1 * (1 + r.postDevEscalation);
  const startY = project.startYear + 1;
  const pricePath = [
    { y: startY, v: p1, k: "Off-plan" },
    { y: startY + 1, v: p2, k: "Off-plan" },
    { y: startY + 2, v: p3, k: "Off-plan" },
    { y: startY + 3, v: q1, k: "Completed" },
    { y: startY + 4, v: q2, k: "Completed" },
  ];
  const maxP = Math.max(...pricePath.map((x) => x.v));

  return (
    <Container className="space-y-6">
      <ScenarioBasis />
      <PageHeader
        eyebrow={<>Costs & revenue · Scenario {active.code}</>}
        title="Cost and revenue analysis"
        description="Development cost build-up, phasing and component economics, with the revenue streams that pay for them."
      />
      <KpiStrip metrics={m} keys={(["totalDevelopmentCost", "hardCost", "totalSalesRevenue", "netSalesCollections", "totalNoi", "terminalValue", "devMargin"] as const).filter((k) => !irrelevantMetric(project, k)).slice(0, 6)} base={showDelta ? baseRes.metrics : undefined} />

      <div className="grid gap-6 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Development cost build-up" description={`Total ${sar(tdc)} · SAR ${num(tdc / gfa)}/sqm of built-up area`} badge={<Provenance kind="calculated" />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-[12.5px]">
              <thead>
                <tr className="border-b bg-muted/40 text-[10.5px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 text-left font-medium">Cost line</th>
                  <th className="px-3 py-2.5 text-right font-medium">SAR M</th>
                  <th className="w-[22%] px-3 py-2.5 text-left font-medium">Share</th>
                  <th className="px-3 py-2.5 text-right font-medium">SAR/sqm</th>
                  {showDelta && <th className="px-5 py-2.5 text-right font-medium">vs base</th>}
                </tr>
              </thead>
              {groups.map((g) => {
                const gl = lines.filter((l) => l.group === g);
                if (!gl.length) return null;
                const sub = gl.reduce((x, y) => x + y.value, 0);
                return (
                  <tbody key={g}>
                    <tr className="bg-muted/20">
                      <td className="px-5 py-2 text-[11px] font-semibold tracking-[0.12em] text-gold-deep uppercase">{g}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular">{(sub / 1e6).toFixed(1)}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground">{pct(sub / tdc, 1)}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular">{num(sub / gfa)}</td>
                      {showDelta && <td />}
                    </tr>
                    {gl.map((l, i) => (
                      <tr key={l.key} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="px-5 py-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-navy-900">{l.label}</span>
                            {isCorniche && <CellRef cell={l.cell} />}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{l.basis}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular">{(l.value / 1e6).toFixed(1)}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-muted">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${(l.value / maxLine) * 100}%` }}
                                transition={{ delay: i * 0.03, duration: 0.5 }}
                                className={cn("h-full rounded-full", g === "Land" ? "bg-slate-brand" : g === "Hard cost" ? "bg-navy-800" : "bg-gold")}
                              />
                            </div>
                            <span className="w-10 text-right text-[11px] text-muted-foreground tabular">{pct(l.value / tdc, 1)}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right text-muted-foreground tabular">{num(l.value / gfa)}</td>
                        {showDelta && (
                          <td className="px-5 py-2 text-right">
                            <Delta value={l.value - (baseLines[l.key] ?? 0)} format="sarM" up={false} size="xs" />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
              <tfoot>
                <tr className="bg-navy-900 text-white">
                  <td className="px-5 py-3 font-semibold">Total development cost</td>
                  <td className="px-3 py-3 text-right font-semibold tabular">{(tdc / 1e6).toFixed(1)}</td>
                  <td className="px-3 py-3 text-[11px] text-white/60">100%</td>
                  <td className="px-3 py-3 text-right tabular">{num(tdc / gfa)}</td>
                  {showDelta && (
                    <td className="px-5 py-3 text-right">
                      <Delta value={tdc - baseRes.metrics.totalDevelopmentCost} format="sarM" up={false} size="xs" dark />
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        </Panel>

        <div className="space-y-6 xl:col-span-2">
          <Panel title="Cost phasing" description="Annual spend by category (SAR M)">
            <CostPhasingChart r={result} />
          </Panel>
          {comps.hasResi && (
          <Panel title="Residential pricing path" description="SAR per saleable sqm" badge={<Provenance kind={isCorniche ? "workbook" : "illustrative"} />}>
            <div className="flex h-40 items-end gap-3">
              {pricePath.map((x, i) => (
                <div key={x.y} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-semibold tabular">{num(x.v / 1000, 1)}k</span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${(x.v / maxP) * 100}px` }}
                    transition={{ delay: i * 0.06, duration: 0.5 }}
                    className={cn("w-full rounded-t-md", x.k === "Off-plan" ? "bg-gold" : "bg-gold-deep")}
                  />
                  <span className="text-[11px] text-muted-foreground tabular">{x.y}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-gold" /> Off-plan ({pct(r.offPlanShare, 0)} of units)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-gold-deep" /> Completed (+{pct(r.postDevPremium, 1)} premium)
              </span>
            </div>
          </Panel>
          )}
        </div>
      </div>

      <Panel title="Component economics" description={isCorniche ? "Costs allocated by built-up area and parking bays, as in the workbook's component summary" : "Costs allocated by built-up area (illustrative)"} badge={<Provenance kind="calculated" />}>
        <div className="grid gap-4 md:grid-cols-3">
          {result.components
            .filter((c) => c.bua > 0)
            .map((c) => {
              const Icon = COMP_ICON[c.component];
              const value = c.revenue + c.exitValue;
              return (
                <div key={c.component} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-navy-900">
                      <Icon className="size-4 text-gold-deep" /> {c.component}
                    </span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className={cn("cursor-help rounded-full px-2 py-0.5 text-[11px] font-bold tabular", c.margin >= 0 ? "bg-positive/10 text-positive" : "bg-negative/10 text-negative")}>
                          {pct(c.margin, 1)} profit on cost
                        </span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-[260px]">Return on cost = profit ÷ allocated total cost ({sar(c.profit)} ÷ {sar(c.totalCost)}). It is not a margin on revenue.</TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="mt-1 text-[11.5px] text-muted-foreground">{num(c.bua)} sqm BUA</div>
                  <div className="mt-4 space-y-2 text-[12.5px]">
                    {[
                      ["Land (allocated)", c.land],
                      ["Construction & landscaping", c.construction],
                      ["Parking (by bays)", c.parking],
                      ["Soft costs & DMF", c.soft + c.dmf],
                    ].map(([k, v]) => (
                      <div key={k as string} className="flex justify-between">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="tabular">{sar(v as number)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      <span>Total cost</span>
                      <span className="tabular">{sar(c.totalCost)}</span>
                    </div>
                    {c.component === "Hotel" && m.hotelGraceExcluded > 0 ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Hotel NOI during hold</span>
                          <span className="tabular">{sar(m.hotelNoi)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Less opening grace period</span>
                          <span className="tabular">−{sar(m.hotelGraceExcluded)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">NOI received by investors</span>
                          <span className="tabular">{sar(c.revenue)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{c.component === "Residential" ? "Net sales" : c.component === "Offices" ? "Office NOI during hold" : "NOI during hold"}</span>
                        <span className="tabular">{sar(c.revenue)}</span>
                      </div>
                    )}
                    {c.exitValue > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Exit value (share)</span>
                        <span className="tabular">{sar(c.exitValue)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      <span>Profit</span>
                      <span className={cn("tabular", c.profit >= 0 ? "text-positive" : "text-negative")}>{sar(c.profit)}</span>
                    </div>
                  </div>
                  <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted">
                    <div className="bg-navy-800" style={{ width: `${Math.min(100, (c.totalCost / Math.max(value, c.totalCost)) * 100)}%` }} />
                  </div>
                  <div className="mt-1 flex justify-between text-[10.5px] text-muted-foreground">
                    <span>Cost</span>
                    <span>Value {sar(value)}</span>
                  </div>
                </div>
              );
            })}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Revenue & value timeline" description="Cash received by stream (SAR M)">
          <RevenueTimelineChart r={result} />
        </Panel>
        {result.hotelAnnual.length > 0 && project.baseAssumptions.hotel.keys > 0 ? (
          <Panel title="Hotel operating performance" description={`${Math.round(m.hotelKeys)} keys · operator-managed`} badge={<Provenance kind={isCorniche ? "workbook" : "illustrative"} />} bodyClassName="p-0 overflow-x-auto">
            <table className="w-full min-w-[560px] text-[12.5px]">
              <thead>
                <tr className="border-b bg-muted/40 text-[10.5px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 text-left font-medium">Year</th>
                  <th className="px-3 py-2.5 text-right font-medium">Occupancy</th>
                  <th className="px-3 py-2.5 text-right font-medium">ADR</th>
                  <th className="px-3 py-2.5 text-right font-medium">RevPAR</th>
                  <th className="px-3 py-2.5 text-right font-medium">Revenue</th>
                  <th className="px-3 py-2.5 text-right font-medium">NOI</th>
                  <th className="px-5 py-2.5 text-right font-medium">NOI margin</th>
                </tr>
              </thead>
              <tbody>
                {result.hotelAnnual.map((h) => (
                  <tr key={h.year} className="border-b border-border/50">
                    <td className="px-5 py-2.5 font-medium">{h.year}</td>
                    <td className="px-3 py-2.5 text-right tabular">{pct(h.occupancy, 0)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{num(h.adr)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{num(h.revpar)}</td>
                    <td className="px-3 py-2.5 text-right tabular">{sar(h.revenue)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular">{sar(h.noi)}</td>
                    <td className="px-5 py-2.5 text-right tabular">{pct(h.margin, 1)}</td>
                  </tr>
                ))}
                <tr className="border-b border-border/50 bg-muted/30 font-semibold">
                  <td className="px-5 py-2.5" colSpan={5}>
                    Total hotel NOI {result.hotelAnnual[0]?.year}–{result.hotelAnnual.at(-1)?.year}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">{sar(m.hotelNoi)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
            {m.hotelGraceExcluded > 0 && (
              <p className="border-b px-5 py-2.5 text-[11.5px] text-muted-foreground">
                The first months after opening are excluded from investor cash flow (grace period: −{sar(m.hotelGraceExcluded)}), so hotel NOI <span className="font-semibold text-navy-900">received</span> is {sar(m.hotelNoi - m.hotelGraceExcluded)} — the figure used in Component economics.
              </p>
            )}
            {project.baseAssumptions.office.nla > 0 && (
            <div className="grid grid-cols-3 gap-4 px-5 py-4 text-[12px]">
              <div>
                <div className="text-muted-foreground">Office NLA</div>
                <div className="font-semibold tabular">{num(m.officeNla)} sqm</div>
              </div>
              <div>
                <div className="text-muted-foreground">Office rent</div>
                <div className="font-semibold tabular">SAR {num(a.office.rent)}/sqm</div>
              </div>
              <div>
                <div className="text-muted-foreground">Office NOI (hold)</div>
                <div className="font-semibold tabular">{sar(m.officeNoi)}</div>
              </div>
            </div>
            )}
          </Panel>
        ) : !comps.hasResi && comps.hasOffice ? (
          <Panel title="Office leasing summary" description="Lease-and-hold income asset" badge={<Provenance kind="illustrative" />}>
            <div className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <div className="text-muted-foreground">Net lettable area</div>
                <div className="text-[20px] font-semibold tabular">{num(m.officeNla)} sqm</div>
              </div>
              <div>
                <div className="text-muted-foreground">Rent (opening year)</div>
                <div className="text-[20px] font-semibold tabular">SAR {num(a.office.rent)}/sqm</div>
              </div>
              <div>
                <div className="text-muted-foreground">Occupancy (year 1 → stabilised)</div>
                <div className="text-[20px] font-semibold tabular">
                  {pct(a.office.occupancyY1, 0)} → {pct(a.office.occupancyY3, 0)}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Office NOI received (hold)</div>
                <div className="text-[20px] font-semibold tabular">{sar(m.officeNoi)}</div>
              </div>
              <div className="col-span-2">
                <div className="text-muted-foreground">Exit value at {pct(a.financing.exitCapRate, 2)} cap rate</div>
                <div className="text-[20px] font-semibold tabular">{sar(m.terminalValue)}</div>
              </div>
            </div>
          </Panel>
        ) : (
          <Panel title="Sales summary" description={unitWords(project).many.replace(/^./, (c) => c.toUpperCase())}>
            <div className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <div className="text-muted-foreground">{unitWords(project).many.replace(/^./, (c) => c.toUpperCase())}</div>
                <div className="text-[20px] font-semibold tabular">{num(m.units)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Saleable area</div>
                <div className="text-[20px] font-semibold tabular">{num(m.saleableArea)} sqm</div>
              </div>
              <div>
                <div className="text-muted-foreground">Off-plan revenue</div>
                <div className="text-[20px] font-semibold tabular">{sar(m.offPlanRevenue)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Completed-unit revenue</div>
                <div className="text-[20px] font-semibold tabular">{sar(m.postDevRevenue)}</div>
              </div>
            </div>
          </Panel>
        )}
      </div>
    </Container>
  );
}
