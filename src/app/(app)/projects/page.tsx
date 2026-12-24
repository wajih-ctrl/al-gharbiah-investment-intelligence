"use client";

import { Glossed } from "@/components/kit/term";
import { ArrowRight, LayoutGrid, List, MapPin, Plus, Search, Star } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/kit/container";
import { EmptyState, PageHeader } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Project } from "@/lib/data/projects";
import { num, pct, sar } from "@/lib/format";
import { baseResult, scenarioResult, useRole } from "@/lib/results";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const TYPES = ["All", "Mixed-use", "Residential", "Commercial", "Hospitality"] as const;

export default function ProjectsPage() {
  const projects = useApp((s) => s.projects);
  const scenarios = useApp((s) => s.scenarios);
  const preferred = useApp((s) => s.preferred);
  const active = useApp((s) => s.active);
  const role = useRole();
  const [q, setQ] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]>("All");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [basis, setBasis] = useState<"base" | "selected">("base");

  const list = projects.filter((p) => (type === "All" || p.type === type) && `${p.name} ${p.location} ${p.city}`.toLowerCase().includes(q.toLowerCase()));
  /** Figures shown per project: the base case, or the preferred scenario (else the active one). */
  const focusMetrics = (p: Project) => {
    const baseSc = scenarios.find((s) => s.projectId === p.id && s.isBase);
    const chosen = basis === "base" ? baseSc : (scenarios.find((s) => s.id === preferred[p.id]) ?? scenarios.find((s) => s.id === active[p.id]) ?? baseSc);
    const kind = !chosen || chosen.isBase ? "Base case" : preferred[p.id] === chosen.id ? "Preferred" : "Active";
    const label = chosen && !chosen.isBase ? `${kind} · ${chosen.code} ${chosen.name}` : "Base case";
    return chosen ? { m: scenarioResult(p, chosen).metrics, sc: chosen, kind, label } : { m: baseResult(p).metrics, sc: undefined, kind, label };
  };

  return (
    <Container className="space-y-6">
      <PageHeader
        eyebrow="Portfolio"
        title="Projects"
        description="Al Corniche runs on the validated workbook engine. Other projects use real public facts from algharbiah.sa with illustrative financials."
        actions={
          role.canManageScenarios && (
            <Button asChild className="bg-gold font-semibold text-navy-900 hover:bg-gold/90">
              <Link href="/projects/new">
                <Plus /> New project
              </Link>
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects or cities" className="h-9 pl-9" />
        </div>
        <ToggleGroup type="single" value={type} onValueChange={(v) => v && setType(v as typeof type)} variant="outline" size="sm" className="max-w-full overflow-x-auto">
          {TYPES.map((t) => (
            <ToggleGroupItem key={t} value={t} className="px-3">
              {t}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11.5px] font-medium text-muted-foreground">Figures</span>
          <ToggleGroup type="single" value={basis} onValueChange={(v) => v && setBasis(v as typeof basis)} variant="outline" size="sm">
            <ToggleGroupItem value="base" className="px-3">
              Base case
            </ToggleGroupItem>
            <ToggleGroupItem value="selected" className="px-3">
              Preferred / active
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as typeof view)} variant="outline" size="sm">
          <ToggleGroupItem value="grid" aria-label="Grid view">
            <LayoutGrid />
          </ToggleGroupItem>
          <ToggleGroupItem value="table" aria-label="Table view">
            <List />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {list.length === 0 ? (
        <EmptyState title="No projects match" description="Try a different search or filter." icon={<Search className="size-5" />} />
      ) : view === "grid" ? (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((p, i) => {
            const { m, kind, label } = focusMetrics(p);
            const count = scenarios.filter((s) => s.projectId === p.id).length;
            return (
              <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Link href={`/projects/${p.id}`} className="group block overflow-hidden rounded-2xl border bg-card transition-all hover:-translate-y-1 hover:border-gold hover:shadow-[0_24px_50px_-28px_rgba(22,28,45,0.55)]">
                  <div className="relative h-48 overflow-hidden">
                    <img src={p.image} alt="" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent" />
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-navy-900">{p.type}</span>
                      <span className="rounded-full bg-navy-900/70 px-2.5 py-0.5 text-[11px] font-semibold text-gold backdrop-blur">{p.status}</span>
                    </div>
                    <div className="absolute right-4 bottom-3 left-4 text-white">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[22px] font-semibold tracking-tight">{p.name}</h3>
                        {p.nameAr && (
                          <span className="font-arabic text-[14px] text-white/70" dir="rtl" lang="ar">
                            {p.nameAr}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[12px] text-white/70">
                        <MapPin className="size-3 text-gold" /> {p.location}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-4 p-4">
                    <div className="flex items-center justify-between">
                      <Provenance kind={p.engine === "corniche" ? "workbook" : p.dataSource === "user" ? "user" : "illustrative"} />
                      <span className="text-[11.5px] text-muted-foreground">
                        {count} scenario{count !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className={cn("flex items-center gap-1.5 truncate rounded-md px-2 py-1 text-[11px] font-semibold", kind === "Preferred" ? "bg-gold-soft text-gold-deep" : kind === "Active" ? "bg-navy-800/[0.07] text-navy-800" : "bg-muted text-muted-foreground")}>
                      {kind === "Preferred" && <Star className="size-3 shrink-0 fill-gold-deep" />}
                      <span className="truncate">Figures: {label}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          ["Equity IRR", pct(m.equityIrr, 1)],
                          ["Cost · SAR", sar(m.totalDevelopmentCost, { prefix: false })],
                          ["Revenue · SAR", sar(m.totalRevenue, { prefix: false })],
                          ["Profit · SAR", sar(m.netProfit, { prefix: false })],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <div className="truncate text-[10px] tracking-wide text-muted-foreground uppercase"><Glossed text={k} /></div>
                          <div className="truncate text-[16px] font-semibold text-navy-900 tabular">{v}</div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center justify-between border-t pt-3 text-[12px] text-muted-foreground">
                      <span>
                        {num(p.landArea)} sqm land · {p.investmentPeriod}-yr hold
                      </span>
                      <span className="flex items-center gap-1 font-medium text-navy-900 transition group-hover:gap-2">
                        Open <ArrowRight className="size-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
          {role.canManageScenarios && (
            <Link href="/projects/new" className="grid min-h-[340px] place-items-center rounded-2xl border border-dashed bg-card/50 text-center transition hover:border-gold hover:bg-gold-soft/20">
              <div>
                <div className="mx-auto grid size-12 place-items-center rounded-full bg-gold-soft text-gold-deep">
                  <Plus className="size-6" />
                </div>
                <div className="mt-3 text-[14px] font-semibold text-navy-900">Create new project</div>
                <div className="text-[12px] text-muted-foreground">Illustrative feasibility in under a minute</div>
              </div>
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full min-w-[1100px] text-[13px]">
            <thead>
              <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                <th className="px-5 py-3 text-left font-medium">Project</th>
                <th className="px-3 py-3 text-left font-medium">Type</th>
                <th className="px-3 py-3 text-left font-medium">Status</th>
                <th className="px-3 py-3 text-left font-medium">Data</th>
                <th className="px-3 py-3 text-left font-medium">Figures</th>
                <th className="px-3 py-3 text-right font-medium">Period</th>
                <th className="px-3 py-3 text-right font-medium">Dev. cost</th>
                <th className="px-3 py-3 text-right font-medium">Revenue</th>
                <th className="px-3 py-3 text-right font-medium"><Glossed text="Equity IRR" /></th>
                <th className="px-3 py-3 text-right font-medium"><Glossed text="NPV" /></th>
                <th className="px-5 py-3 text-right font-medium">Scenarios</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const { m, label } = focusMetrics(p);
                return (
                  <tr key={p.id} className="border-b border-border/60 hover:bg-muted/30">
                    <td className="px-5 py-3">
                      <Link href={`/projects/${p.id}`} className="flex items-center gap-3">
                        <img src={p.image} alt="" className="size-10 rounded-lg object-cover" />
                        <span>
                          <span className="block font-semibold text-navy-900 hover:underline">{p.name}</span>
                          <span className="block text-[11.5px] text-muted-foreground">{p.location}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">{p.type}</td>
                    <td className="px-3 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", p.status === "Under review" ? "bg-gold-soft text-gold-deep" : "bg-muted text-muted-foreground")}>{p.status}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Provenance kind={p.engine === "corniche" ? "workbook" : p.dataSource === "user" ? "user" : "illustrative"} />
                    </td>
                    <td className="max-w-[160px] truncate px-3 py-3 text-[12px] text-muted-foreground">{label}</td>
                    <td className="px-3 py-3 text-right tabular">{p.investmentPeriod} yrs</td>
                    <td className="px-3 py-3 text-right tabular">{sar(m.totalDevelopmentCost)}</td>
                    <td className="px-3 py-3 text-right tabular">{sar(m.totalRevenue)}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular">{pct(m.equityIrr, 2)}</td>
                    <td className="px-3 py-3 text-right tabular">{sar(m.npv)}</td>
                    <td className="px-5 py-3 text-right tabular">{scenarios.filter((s) => s.projectId === p.id).length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Container>
  );
}
