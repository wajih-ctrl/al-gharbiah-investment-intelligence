"use client";

import { ArrowRight, Briefcase, Building2, CircleAlert, CircleCheck, Hotel, House, Lightbulb, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Donut, C } from "@/components/charts/finance-charts";
import { Gantt } from "@/components/charts/viz";
import { Container } from "@/components/kit/container";
import { KpiStrip, StatInline } from "@/components/kit/kpi";
import { Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { JourneyStrip } from "@/components/project/journey";
import { componentsOf } from "@/lib/changes";
import { unitWords } from "@/lib/data/projects";
import { ScenarioBasis } from "@/components/project/scenario-basis";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { reviewFlags } from "@/lib/analysis";
import { num, pct, sar, shortDate, timeAgo } from "@/lib/format";
import { quickInsights } from "@/lib/insights";
import { HEADLINE } from "@/lib/metrics";
import { scenarioAssumptions } from "@/lib/results";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const COMP_ICON = { residential: House, hotel: Hotel, office: Briefcase, retail: Building2, villas: House } as const;

export default function ProjectOverview() {
  const { project, scenarios, active, result, baseRes } = useProjectPage();
  const activity = useApp((s) => s.activity);
  const insights = useMemo(() => (project && active ? quickInsights({ project, scenarios, focus: active }) : []), [project, scenarios, active]);
  if (!project || !active || !result || !baseRes) return null;
  const m = result.metrics;
  const a = scenarioAssumptions(project, active);
  const d = a.development;
  const flags = reviewFlags(project, result);
  const projActivity = activity.filter((x) => x.projectId === project.id).slice(0, 6);

  const yr = (mIdx: number) => 2027 + (mIdx - 1) / 12;
  const cs = d.constructionStart;
  const ce = cs + d.constructionDuration;
  const end = result.months;
  const comps = componentsOf(project);
  const opsLabel = comps.hasHotel && comps.hasOffice ? "Hotel & office operations" : comps.hasHotel ? "Hotel operations" : "Office leasing & operations";
  const bars = [
    { label: "Design & approvals", from: yr(1), to: yr(1 + d.designDuration), color: "#6d758f", note: `${d.designDuration} mo` },
    { label: "Construction", from: yr(cs), to: yr(ce), color: C.navy, note: `${d.constructionDuration} months` },
    ...(comps.hasResi && a.residential.offPlanShare > 0 ? [{ label: "Off-plan sales", from: yr(cs), to: yr(cs + 36), color: C.gold, note: `${pct(a.residential.offPlanShare, 0)} of units` }] : []),
    ...(comps.hasResi && a.residential.offPlanShare < 1 ? [{ label: "Completed-unit sales", from: yr(ce), to: yr(Math.min(end, ce + 24)), color: C.goldDeep, note: `${pct(1 - a.residential.offPlanShare, 0)} of units` }] : []),
    ...(m.totalNoi > 0 ? [{ label: opsLabel, from: yr(ce), to: yr(end + 1), color: C.mint, note: "Hold" }] : []),
    { label: "Exit & final distribution", from: yr(end), to: yr(end + 1), color: C.terra, note: "" },
  ];

  const cashEq = a.financing.alGharbiahEquity + a.financing.otherInvestorEquity;
  const uses = [
    { name: "Land (funded by equity)", value: m.landCost, color: C.slate },
    { name: "Hard construction", value: m.hardCost, color: C.navy },
    { name: "Soft costs & DMF", value: m.softCosts + m.dmf, color: C.gold },
    { name: "Interest & finance fees", value: m.totalInterest + m.bankFee + m.fundFees, color: C.terra },
  ];

  return (
    <Container className="space-y-6">
      <ScenarioBasis />
      <KpiStrip metrics={m} keys={HEADLINE} base={active.isBase ? undefined : baseRes.metrics} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Project at a glance"
          badge={<Provenance kind={project.engine === "corniche" ? "workbook" : "illustrative"} />}
          description={project.description}
        >
          <div className="grid gap-3 md:grid-cols-3">
            {project.components.map((c) => {
              const Icon = COMP_ICON[c.kind];
              return (
                <div key={c.label} className="relative overflow-hidden rounded-xl border bg-gradient-to-br from-card to-muted/40 p-4">
                  <Icon className="absolute -right-3 -bottom-3 size-20 text-navy-900/[0.04]" />
                  <div className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
                    <Icon className="size-4 text-gold-deep" /> {c.label}
                  </div>
                  <div className="mt-1.5 text-[26px] font-semibold tracking-tight text-navy-900 tabular">{c.value}</div>
                  <div className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{c.detail}</div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-5 sm:grid-cols-4">
            <StatInline label="Land area" value={`${num(d.landArea)} sqm`} />
            <StatInline label="Built-up area" value={`${num(d.gfa)} sqm`} hint={`FAR ${(d.gfa / d.landArea).toFixed(2)}x`} />
            {comps.hasResi ? (
              <>
                <StatInline label={unitWords(project).many.replace(/^./, (c) => c.toUpperCase())} value={num(m.units)} hint={`${num(m.saleableArea)} sqm saleable`} />
                <StatInline label="Avg. sale price" value={`SAR ${num(m.avgSalePrice)}/sqm`} hint="Blended off-plan & completed" />
              </>
            ) : (
              <>
                {comps.hasHotel && <StatInline label="Hotel keys" value={num(m.hotelKeys)} hint={`ADR SAR ${num(a.hotel.adr)}`} />}
                {comps.hasOffice && <StatInline label="Office NLA" value={`${num(m.officeNla)} sqm`} hint={`SAR ${num(a.office.rent)}/sqm/yr`} />}
              </>
            )}
            <StatInline label="Development cost" value={sar(m.totalDevelopmentCost)} hint={`SAR ${num(m.totalDevelopmentCost / d.gfa)}/sqm BUA`} />
            <StatInline label="Equity" value={sar(m.equity)} hint={`${sar(m.equity - cashEq)} land in kind + ${sar(cashEq)} cash`} />
            <StatInline label="Peak debt" value={sar(m.peakDebt)} hint={`${pct(m.loanToCost, 1)} loan-to-cost`} />
            <StatInline label="Exit value" value={sar(m.terminalValue)} hint={m.terminalValue ? `at ${pct(a.financing.exitCapRate, 2)} cap rate` : "No income assets"} />
          </div>
          <div className="mt-5 rounded-xl bg-muted/50 px-4 py-3 text-[12.5px] text-muted-foreground">
            <span className="font-semibold text-navy-900">Financing structure · </span>
            {project.financingStructure}
            {project.publicFacts && (
              <span className="mt-1 block">
                <span className="font-semibold text-navy-900">Public facts · </span>
                {project.publicFacts}
              </span>
            )}
          </div>
        </Panel>

        <Panel title="Uses of funds" description="Total cost including financing" badge={<Provenance kind="calculated" />}>
          <Donut
            data={uses}
            size={170}
            className="sm:flex-col"
            center={
              <div>
                <div className="text-[10.5px] tracking-wide text-muted-foreground uppercase">Total</div>
                <div className="text-[18px] font-semibold text-navy-900">{sar(uses.reduce((x, y) => x + y.value, 0), { unit: "bn" })}</div>
              </div>
            }
          />
          <div className="mt-5 space-y-2 border-t pt-4">
            <div className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Funded by</div>
            {(() => {
              const total = uses.reduce((x, y) => x + y.value, 0);
              const internal = Math.max(0, total - m.equity - m.peakDebt);
              const parts = [
                { label: "Equity", v: m.equity, c: C.navy },
                { label: "Peak bank debt", v: m.peakDebt, c: C.gold },
                { label: "Sales & operating cash", v: internal, c: C.mint },
              ];
              return (
                <>
                  <div className="flex h-3 overflow-hidden rounded-full">
                    {parts.map((p) => (
                      <div key={p.label} style={{ width: `${(p.v / total) * 100}%`, background: p.c }} />
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {parts.map((p) => (
                      <div key={p.label}>
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <span className="size-2 rounded-sm" style={{ background: p.c }} />
                          {p.label}
                        </div>
                        <div className="font-semibold tabular">{sar(p.v)}</div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </Panel>
      </div>

      <Panel title="Programme" description={`${result.months + 1} monthly periods: Month 0 (land contribution, ${result.dates[0].toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}) + ${result.months} months, ${shortDate(result.dates[1])} – ${shortDate(result.dates[result.months])}`} badge={<Provenance kind="workbook" detail="Programme durations from the workbook timeline (rows 120–152)." />}>
        <Gantt start={2027} end={2027 + Math.ceil((end + 1) / 12)} bars={bars} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="AI analyst highlights"
          badge={<Provenance kind="ai" />}
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href={`/projects/${project.id}/insights`}>
                Open analyst <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          }
        >
          <div className="space-y-3">
            {insights.map((i) => (
              <Link
                key={i.title}
                href={`/projects/${project.id}/insights?ask=${i.intent}`}
                className="group flex gap-3 rounded-xl border p-3 transition hover:border-gold/60 hover:bg-gold-soft/20"
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg",
                    i.tone === "warn" ? "bg-warning/15 text-warning" : i.tone === "pos" ? "bg-positive/10 text-positive" : "bg-navy-800/[0.07] text-navy-800",
                  )}
                >
                  {i.tone === "warn" ? <TriangleAlert className="size-4" /> : i.tone === "pos" ? <CircleCheck className="size-4" /> : <Lightbulb className="size-4" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-navy-900">{i.title}</span>
                  <span className="block text-[12px] leading-relaxed text-muted-foreground">{i.body}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel title="Assumptions to review" description="Inputs that deserve a second look before committee">
          <div className="space-y-2.5">
            {flags.map((f) => (
              <Link key={f.id} href={f.href} className="flex gap-3 rounded-lg p-2 transition hover:bg-muted/60">
                <CircleAlert className={cn("mt-0.5 size-4 shrink-0", f.level === "review" ? "text-negative" : f.level === "watch" ? "text-warning" : "text-positive")} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-navy-900">{f.title}</span>
                  <span className="block text-[12px] leading-relaxed text-muted-foreground">{f.detail}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel title="Recent activity" description="This session">
          {projActivity.length === 0 ? (
            <div className="text-[13px] text-muted-foreground">No activity yet.</div>
          ) : (
            <ol className="relative space-y-4 border-l border-border pl-5">
              {projActivity.map((x) => (
                <li key={x.id} className="relative">
                  <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background bg-gold" />
                  <div className="text-[12.5px] leading-snug text-navy-900">{x.what}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {x.who} · {timeAgo(x.at)}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <JourneyStrip projectId={project.id} />
    </Container>
  );
}
