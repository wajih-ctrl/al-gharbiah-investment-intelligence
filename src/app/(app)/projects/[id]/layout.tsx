"use client";

import { Glossed } from "@/components/kit/term";
import { MapPin, Plus, Star } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MetricValue } from "@/components/kit/kpi";
import { EmptyState } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { useProjectPage } from "@/components/project/use-project";
import { projectTabs } from "@/components/shell/nav";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApp } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { cn } from "@/lib/utils";

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  const { project, scenarios, active, result, role } = useProjectPage();
  const pathname = usePathname();
  const setActive = useApp((s) => s.setActive);
  const preferred = useApp((s) => (project ? s.preferred[project.id] : undefined));
  const setUi = useUi((s) => s.set);

  if (!project || !active || !result) {
    return (
      <div className="p-8">
        <EmptyState title="Project not found" description="It may have been deleted in this session." action={<Button asChild><Link href="/projects">Back to projects</Link></Button>} />
      </div>
    );
  }

  const tabs = projectTabs(project.id);
  const m = result.metrics;

  return (
    <div>
      <div className="no-print relative isolate overflow-hidden bg-navy-900 text-white">
        <img src={project.image} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-900/90 to-navy-900/40" />
        <div className="mx-auto flex max-w-[1480px] flex-col gap-5 px-4 pt-6 pb-0 md:px-8 md:pt-7">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ring-1 ring-white/15">{project.type}</span>
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gold uppercase ring-1 ring-gold/30">{project.status}</span>
                <Provenance
                  kind={project.engine === "corniche" ? "workbook" : project.dataSource === "user" ? "user" : "illustrative"}
                  detail={project.engine === "corniche" ? "Validated engine reproducing Al Corniche Project_20261218.xlsm." : "Simplified illustrative model — figures are placeholders, not workbook outputs."}
                />
              </div>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <h1 className="text-[30px] leading-tight font-semibold tracking-tight md:text-[36px]">{project.name}</h1>
                {project.nameAr && (
                  <span className="font-arabic text-[18px] text-white/60" dir="rtl" lang="ar">
                    {project.nameAr}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/65">
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-gold" /> {project.location}
                </span>
                <span>{project.tagline}</span>
                <span>
                  {project.startYear}–{project.startYear + project.investmentPeriod - 1} · {project.investmentPeriod}-year investment
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex gap-5 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 backdrop-blur">
                <div>
                  <div className="text-[10.5px] tracking-wide text-white/50 uppercase"><Glossed text="Equity IRR" /></div>
                  <div className="text-[20px] font-semibold text-gold">
                    <MetricValue value={m.equityIrr} format="pct" />
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] tracking-wide text-white/50 uppercase"><Glossed text="NPV @10%" /></div>
                  <div className="text-[20px] font-semibold">
                    <MetricValue value={m.npv} format="sarM" />
                  </div>
                </div>
                <div className="hidden sm:block">
                  <div className="text-[10.5px] tracking-wide text-white/50 uppercase"><Glossed text="MoIC" /></div>
                  <div className="text-[20px] font-semibold">
                    <MetricValue value={m.moic} format="x" />
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[10.5px] tracking-wide text-white/50 uppercase">{preferred === active.id ? "★ Preferred scenario" : active.isBase ? "Viewing · base case" : "Viewing · active scenario"}</div>
                <Select value={active.id} onValueChange={(v) => setActive(project.id, v)}>
                  <SelectTrigger className="h-10 w-[240px] border-white/15 bg-white/[0.06] text-white data-[placeholder]:text-white/60 [&_svg]:text-white/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scenarios.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                          {s.code}
                        </span>
                        <span className="truncate">{s.name}</span>
                        {preferred === s.id && <Star className="size-3.5 fill-gold text-gold" />}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button
                      size="lg"
                      disabled={!role.canManageScenarios}
                      onClick={() => setUi({ createScenario: { projectId: project.id } })}
                      className="h-10 gap-2 bg-gold px-4 font-semibold text-navy-900 shadow-[0_8px_24px_-10px_rgba(219,179,87,0.8)] hover:bg-gold/90"
                    >
                      <Plus className="size-4" /> Create Scenario
                    </Button>
                  </span>
                </TooltipTrigger>
                {!role.canManageScenarios && <TooltipContent>{role.title} has read-only access to scenarios</TooltipContent>}
              </Tooltip>
            </div>
          </div>

          <nav className="-mx-1 flex gap-1 overflow-x-auto scrollbar-thin">
            {tabs.map((t) => {
              const on = t.match === "exact" ? pathname === t.href : pathname.startsWith(t.href);
              return (
                <Link
                  key={t.key}
                  href={t.href}
                  className={cn(
                    "relative flex h-11 shrink-0 items-center gap-2 rounded-t-lg px-3.5 text-[13.5px] font-medium transition-colors",
                    on ? "bg-background text-navy-900" : "text-white/65 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <t.icon className={cn("size-4", on ? "text-gold-deep" : "text-white/45")} />
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
      {children}
    </div>
  );
}
