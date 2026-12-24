"use client";

import { Eye, Layers, Star } from "lucide-react";
import Link from "next/link";
import { useProjectPage } from "@/components/project/use-project";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * States which scenario the figures on a page come from — base case, active or
 * preferred — and offers to switch to the preferred case when another is open.
 */
export function ScenarioBasis({ className }: { className?: string }) {
  const { project, active, scenarios } = useProjectPage();
  const preferredId = useApp((s) => (project ? s.preferred[project.id] : undefined));
  const setActive = useApp((s) => s.setActive);
  if (!project || !active) return null;
  const preferred = scenarios.find((s) => s.id === preferredId);
  const isPreferred = preferred?.id === active.id;
  const kind = isPreferred ? "Preferred scenario" : active.isBase ? "Base case" : "Active scenario";

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-2.5 text-[12.5px]",
        isPreferred ? "border-gold/50 bg-gold-soft/40" : "bg-card",
        className,
      )}
    >
      <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase", isPreferred ? "bg-gold text-navy-900" : active.isBase ? "bg-muted text-muted-foreground" : "bg-navy-900 text-white")}>
        {isPreferred ? <Star className="size-3 fill-navy-900" /> : <Eye className="size-3" />}
        {kind}
      </span>
      <span className="text-navy-900">
        Figures on this page are for <span className="font-semibold">{active.isBase ? `the base case (${active.code})` : `Scenario ${active.code} — ${active.name}`}</span>
        {!active.isBase && <span className="text-muted-foreground">, with variances against the base case</span>}.
      </span>
      <span className="ml-auto flex items-center gap-2 text-muted-foreground">
        {preferred && !isPreferred ? (
          <>
            <span>
              Preferred: <span className="font-semibold text-gold-deep">★ {preferred.code} — {preferred.name}</span>
            </span>
            <button onClick={() => setActive(project.id, preferred.id)} className="rounded-md border bg-background px-2 py-1 text-[11.5px] font-medium text-navy-900 hover:border-gold">
              View preferred
            </button>
          </>
        ) : !preferred ? (
          <Link href={`/projects/${project.id}/compare`} className="flex items-center gap-1 text-[11.5px] font-medium text-navy-900 hover:underline">
            <Layers className="size-3.5" /> No preferred scenario yet — compare
          </Link>
        ) : null}
      </span>
    </div>
  );
}
