"use client";

import { Glossed } from "@/components/kit/term";
import { ArrowRight, Check, CircleCheck, FolderKanban, Layers, Lightbulb, Plus, ShieldAlert, Star, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useMemo } from "react";
import { RankBars } from "@/components/charts/viz";
import { Container } from "@/components/kit/container";
import { MetricValue } from "@/components/kit/kpi";
import { Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { Button } from "@/components/ui/button";
import { BRAND_IMAGES } from "@/lib/data/projects";
import { reviewFlags, riskRegister } from "@/lib/analysis";
import { pct, sar, timeAgo } from "@/lib/format";
import { quickInsights } from "@/lib/insights";
import { fmtDelta } from "@/lib/metrics";
import { baseResult, scenarioResult, useRole } from "@/lib/results";
import { useApp } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { cn } from "@/lib/utils";

const SEED_ACTIVITY = new Set(["a1", "a2", "a3"]);

export default function Dashboard() {
  const role = useRole();
  const projects = useApp((s) => s.projects);
  const scenarios = useApp((s) => s.scenarios);
  const preferredMap = useApp((s) => s.preferred);
  const activeMap = useApp((s) => s.active);
  const activity = useApp((s) => s.activity);
  const reports = useApp((s) => s.reports);
  const chats = useUi((s) => s.chats);

  const featured = projects.find((p) => p.id === "al-corniche") ?? projects[0];
  const fScen = scenarios.filter((s) => s.projectId === featured?.id);
  const focus = fScen.find((s) => s.id === preferredMap[featured?.id ?? ""]) ?? fScen.find((s) => s.id === activeMap[featured?.id ?? ""]) ?? fScen[0];
  const insights = useMemo(() => (featured && focus ? quickInsights({ project: featured, scenarios: fScen, focus }) : []), [featured, focus, fScen]);

  if (!featured || !focus) return null;
  const fr = scenarioResult(featured, focus);
  const fm = fr.metrics;
  const bm = baseResult(featured).metrics;
  const portfolio = projects.map((p) => ({ p, m: baseResult(p).metrics }));
  const totalTdc = portfolio.reduce((s, x) => s + x.m.totalDevelopmentCost, 0);
  const totalEquity = portfolio.reduce((s, x) => s + x.m.equity, 0);
  const totalUnits = portfolio.reduce((s, x) => s + x.m.units, 0);
  const totalRevenue = portfolio.reduce((s, x) => s + x.m.totalRevenue, 0);
  const totalProfit = portfolio.reduce((s, x) => s + x.m.netProfit, 0);
  const risks = riskRegister(fr, baseResult(featured), featured, focus).slice(0, 3);
  const basis = preferredMap[featured.id] === focus.id ? "Preferred" : focus.isBase ? "Base case" : "Active";
  const basisLabel = focus.isBase ? "Base case" : `${basis} scenario ${focus.code}`;
  const flags = reviewFlags(featured, fr).filter((f) => f.level !== "ok").slice(0, 4);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = role.person.split(" ")[0];

  const userActs = activity.filter((a) => !SEED_ACTIVITY.has(a.id) && a.projectId === featured.id);
  const journey = [
    { t: "Open Al Corniche", done: true, href: `/projects/${featured.id}` },
    { t: "Adjust assumptions", done: userActs.some((a) => a.kind === "assumption" || a.kind === "scenario"), href: `/projects/${featured.id}/model` },
    { t: "Compare scenarios", done: !!preferredMap[featured.id], href: `/projects/${featured.id}/compare` },
    { t: "Ask the AI analyst", done: (chats[featured.id]?.length ?? 0) > 0, href: `/projects/${featured.id}/insights` },
    { t: "Generate summary", done: reports.some((r) => r.projectId === featured.id), href: `/projects/${featured.id}/reports` },
  ];
  const doneCount = journey.filter((j) => j.done).length;
  const next = journey.find((j) => !j.done);

  return (
    <Container className="space-y-6">
      {/* Hero */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-navy-900 text-white">
        <img src={BRAND_IMAGES.kingdom} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-900/90 to-navy-900/30" />
        <div className="absolute inset-0 -z-10 arch-grid opacity-20" />
        <div className="grid gap-8 p-6 md:p-9 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <div className="text-[12px] font-semibold tracking-[0.18em] text-gold uppercase">
              {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · {role.title}
            </div>
            <h1 className="mt-2 text-[32px] leading-tight font-semibold tracking-tight md:text-[40px]">
              {greet}, {first}.
            </h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/65">
              {role.id === "board"
                ? `Al Corniche is under review at ${pct(fm.equityIrr, 1)} equity IRR. Here is the executive view of the portfolio.`
                : `Al Corniche is under review — ${fScen.length} scenarios built, ${preferredMap[featured.id] ? "preferred case selected" : "no preferred scenario selected yet"}.`}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild className="h-10 bg-gold px-4 font-semibold text-navy-900 hover:bg-gold/90">
                <Link href={next?.href ?? `/projects/${featured.id}`}>
                  {next ? `Continue: ${next.t}` : "Open Al Corniche"} <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-10 border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white">
                <Link href={`/projects/${featured.id}/scenarios`}>
                  <Layers className="text-gold" /> View scenarios
                </Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 self-end sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {[
              { k: "Active projects", v: String(projects.length), s: `${scenarios.length} saved scenarios` },
              { k: "Development cost", v: sar(totalTdc, { unit: "bn" }), s: `Base case · ${Math.round(totalUnits).toLocaleString()} units` },
              { k: "Projected revenue", v: sar(totalRevenue, { unit: "bn" }), s: "Base case · sales, ops & exit" },
              { k: "Expected profit", v: sar(totalProfit, { unit: "bn" }), s: "Base case · net to investors" },
              { k: "Equity committed", v: sar(totalEquity, { unit: "bn" }), s: "Base case · land + cash" },
              { k: "Al Corniche IRR", v: pct(fm.equityIrr, 2), s: focus.isBase ? "Base case" : `${basis} · ${focus.code} ${focus.name}` },
            ].map((x) => (
              <div key={x.k} className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-sm">
                <div className="truncate text-[10px] tracking-wide text-white/50 uppercase"><Glossed text={x.k} /></div>
                <div className="mt-1 text-[18px] font-semibold whitespace-nowrap text-gold tabular 2xl:text-[21px]">{x.v}</div>
                <div className="truncate text-[11px] text-white/45">{x.s}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-white/10 px-6 py-2.5 text-[11px] text-white/40 md:px-9">Portfolio totals use each project’s base case (validated Al Corniche model + illustrative figures for other projects). Al Corniche panels below show the {basisLabel.toLowerCase()}{focus.isBase ? "" : " with variances against the base case"}.</div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Featured project */}
        <Panel
          className="xl:col-span-2"
          title={
            <span className="flex items-center gap-2">
              {featured.name} <span className="text-[12px] font-normal text-muted-foreground">· {featured.location}</span>
            </span>
          }
          badge={<Provenance kind="workbook" />}
          actions={
            <Button asChild size="sm" variant="outline">
              <Link href={`/projects/${featured.id}`}>
                Open project <ArrowRight />
              </Link>
            </Button>
          }
        >
          <div className="grid gap-5 md:grid-cols-[220px_1fr]">
            <div className="relative overflow-hidden rounded-xl">
              <img src={featured.image} alt="" className="h-full min-h-44 w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/90 to-transparent p-3 text-white">
                <div className="flex items-center gap-1.5 text-[11px]">
                  {preferredMap[featured.id] === focus.id ? <Star className="size-3 fill-gold text-gold" /> : null}
                  {preferredMap[featured.id] === focus.id ? "Preferred" : "Active"} scenario
                </div>
                <div className="text-[13px] font-semibold">
                  {focus.code} — {focus.name}
                </div>
              </div>
            </div>
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ["Equity IRR", fm.equityIrr, "pct", bm.equityIrr],
                    ["NPV @ 10%", fm.npv, "sarM", bm.npv],
                    ["MoIC", fm.moic, "x", bm.moic],
                    ["Peak debt", fm.peakDebt, "sarM", bm.peakDebt],
                  ] as const
                ).map(([k, v, f, b]) => (
                  <div key={k}>
                    <div className="text-[10.5px] tracking-wide text-muted-foreground uppercase"><Glossed text={k} /></div>
                    <div className="text-[22px] font-semibold text-navy-900">
                      <MetricValue value={v} format={f} />
                    </div>
                    {!focus.isBase && <div className={cn("text-[11px] font-semibold", (v - b >= 0) === (k !== "Peak debt") ? "text-positive" : "text-negative")}>{fmtDelta(v - b, f)} vs base</div>}
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-navy-900">Decision journey</span>
                  <span className="text-[11.5px] text-muted-foreground">
                    {doneCount} of {journey.length} steps
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {journey.map((j, i) => (
                    <Link key={j.t} href={j.href} className="group space-y-1.5">
                      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: i * 0.08 }} className={cn("h-1.5 origin-left rounded-full", j.done ? "bg-gold" : "bg-muted group-hover:bg-gold/40")} />
                      <div className={cn("flex items-start gap-1 text-[11px] leading-tight", j.done ? "text-navy-900" : "text-muted-foreground group-hover:text-navy-900")}>
                        {j.done && <Check className="mt-px size-3 shrink-0 text-gold-deep" />}
                        {j.t}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Panel>

        {/* AI brief */}
        <Panel
          title="AI brief"
          badge={<Provenance kind="ai" />}
          description={`${basisLabel} — ${focus.name}`}
          actions={
            <Button asChild size="sm" variant="ghost">
              <Link href={`/projects/${featured.id}/insights`}>
                Open analyst <ArrowRight />
              </Link>
            </Button>
          }
        >
          <div className="space-y-3">
            {insights.map((i) => (
              <Link key={i.title} href={`/projects/${featured.id}/insights?ask=${i.intent}`} className="flex gap-3 rounded-xl border p-3 transition hover:border-gold/60 hover:bg-gold-soft/20">
                <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg", i.tone === "warn" ? "bg-warning/15 text-warning" : i.tone === "pos" ? "bg-positive/10 text-positive" : "bg-navy-800/[0.07] text-navy-800")}>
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
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Key financial risks"
          badge={<Provenance kind="calculated" />}
          description={`Al Corniche · ${basisLabel} — scored from the model`}
          actions={
            <Button asChild size="sm" variant="ghost">
              <Link href={`/projects/${featured.id}/insights?ask=risks`}>
                Mitigations <ArrowRight />
              </Link>
            </Button>
          }
        >
          <div className="space-y-2.5">
            {risks.map((r) => (
              <div key={r.id} className="flex gap-3 rounded-xl border p-3">
                <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg", r.severity === "High" ? "bg-negative/10 text-negative" : r.severity === "Medium" ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground")}>
                  <ShieldAlert className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-navy-900">{r.title}</span>
                    <span className={cn("rounded-full px-1.5 py-px text-[10px] font-semibold", r.severity === "High" ? "bg-negative/10 text-negative" : r.severity === "Medium" ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground")}>{r.severity}</span>
                  </span>
                  <span className="block text-[12px] leading-relaxed text-muted-foreground">{r.evidence}</span>
                </span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Assumptions requiring review"
          badge={<Provenance kind="workbook" />}
          description="Inputs in the Al Corniche workbook worth a second look"
          actions={
            <Button asChild size="sm" variant="ghost">
              <Link href={`/projects/${featured.id}/model`}>
                Open model <ArrowRight />
              </Link>
            </Button>
          }
        >
          <div className="space-y-2.5">
            {flags.map((f) => (
              <Link key={f.id} href={f.href} className="flex gap-3 rounded-xl border p-3 transition hover:border-gold/60 hover:bg-gold-soft/20">
                <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg", f.level === "review" ? "bg-warning/15 text-warning" : "bg-navy-800/[0.07] text-navy-800")}>
                  {f.level === "review" ? <TriangleAlert className="size-4" /> : <Lightbulb className="size-4" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-navy-900">{f.title}</span>
                  <span className="block text-[12px] leading-relaxed text-muted-foreground">{f.detail}</span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Al Corniche scenarios"
          description="Equity IRR vs 12% hurdle"
          actions={
            <div className="flex gap-1">
              <Button asChild size="sm" variant="ghost">
                <Link href={`/projects/${featured.id}/scenarios`}>View</Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/projects/${featured.id}/compare`}>
                  Compare <ArrowRight />
                </Link>
              </Button>
            </div>
          }
        >
          <RankBars
            format="pct"
            reference={featured.baseAssumptions.financing.hurdleRate}
            referenceLabel="12% hurdle"
            items={[...fScen]
              .map((s) => ({ s, v: scenarioResult(featured, s).metrics.equityIrr }))
              .sort((a, b) => b.v - a.v)
              .map(({ s, v }) => ({ label: `${s.code} · ${s.name}`, value: v, color: s.color, highlight: preferredMap[featured.id] === s.id }))}
          />
        </Panel>

        <Panel
          title="Project pipeline"
          actions={
            <Button asChild size="sm" variant="ghost">
              <Link href="/projects">
                All projects <ArrowRight />
              </Link>
            </Button>
          }
          bodyClassName="p-2"
        >
          <div className="space-y-1">
            {portfolio.map(({ p, m }) => (
              <Link key={p.id} href={`/projects/${p.id}`} className="flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-muted/60">
                <img src={p.image} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-navy-900">{p.name}</span>
                    <Provenance kind={p.engine === "corniche" ? "workbook" : p.dataSource === "user" ? "user" : "illustrative"} compact />
                  </span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {p.type} · {p.status} · {p.city}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-[13px] font-semibold tabular">{pct(m.equityIrr, 1)}</span>
                  <span className="block text-[11px] text-muted-foreground tabular">{sar(m.totalDevelopmentCost)}</span>
                </span>
              </Link>
            ))}
            {role.canManageScenarios && (
              <Link href="/projects/new" className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-2.5 text-[12.5px] text-muted-foreground hover:border-gold hover:text-navy-900">
                <Plus className="size-4" /> New project
              </Link>
            )}
          </div>
        </Panel>

        <Panel title="Activity" description="This session" bodyClassName="max-h-[360px] overflow-y-auto scrollbar-thin">
          <ol className="relative space-y-4 border-l border-border pl-5">
            {activity.slice(0, 10).map((x) => (
              <li key={x.id} className="relative">
                <span className={cn("absolute top-1.5 -left-[25px] size-2.5 rounded-full border-2 border-background", x.kind === "decision" ? "bg-gold" : x.kind === "report" ? "bg-positive" : "bg-navy-800/50")} />
                <div className="text-[12.5px] leading-snug text-navy-900">{x.what}</div>
                <div className="text-[11px] text-muted-foreground">
                  {x.who} · {timeAgo(x.at)}
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {role.id === "admin" && (
        <Link href="/admin" className="flex items-center justify-between rounded-2xl border bg-card p-4 transition hover:border-gold">
          <span className="flex items-center gap-3">
            <FolderKanban className="size-5 text-gold-deep" />
            <span className="text-[13.5px] font-semibold text-navy-900">Manage projects, roles, categories and templates</span>
          </span>
          <ArrowRight className="size-4" />
        </Link>
      )}
    </Container>
  );
}
