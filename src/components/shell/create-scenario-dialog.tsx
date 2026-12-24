"use client";

import { Copy, Layers, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { activeLevers, formatLever, ZERO_LEVERS, type Levers } from "@/lib/levers";
import { useApp } from "@/lib/store";
import { SCENARIO_TEMPLATES } from "@/lib/templates";
import { useUi } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function CreateScenarioDialog() {
  const req = useUi((s) => s.createScenario);
  const set = useUi((s) => s.set);
  const router = useRouter();
  const createScenario = useApp((s) => s.createScenario);
  const project = useApp((s) => s.projects.find((p) => p.id === req?.projectId));
  const scenarios = useApp((s) => s.scenarios);
  const activeId = useApp((s) => (req ? s.active[req.projectId] : undefined));
  const current = scenarios.find((x) => x.id === (req?.fromId ?? activeId));
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [start, setStart] = useState<string>("base");

  const [prevReq, setPrevReq] = useState(req);
  if (req !== prevReq) {
    setPrevReq(req);
    if (req) {
      setName("");
      setDesc("");
      setStart(req.fromId ? "current" : "base");
    }
  }

  const tpl = SCENARIO_TEMPLATES.find((t) => t.id === start);
  const levers: Levers = start === "current" && current ? current.levers : tpl ? tpl.levers : ZERO_LEVERS;
  const finalName = name.trim() || (tpl ? tpl.name : start === "current" && current ? `${current.name} (variant)` : "New scenario");

  const submit = () => {
    if (!req) return;
    const id = createScenario({
      projectId: req.projectId,
      name: finalName,
      description: desc.trim() || (tpl ? tpl.description : start === "current" && current ? `Variant of ${current.code} — ${current.name}` : "Custom scenario"),
      levers: { ...levers },
      overrides: start === "current" && current ? structuredClone(current.overrides) : {},
    });
    set({ createScenario: null });
    toast.success(`Scenario created — ${finalName}`, { description: "Adjust the levers, then save. Results recalculate live." });
    router.push(`/projects/${req.projectId}/scenarios?s=${id}`);
  };

  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && set({ createScenario: null })}>
      <DialogContent className="max-w-xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create scenario</DialogTitle>
          <DialogDescription>
            {project ? `${project.name} · ` : ""}Start from the base case, the current scenario or a stress template. You can fine-tune every lever afterwards.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="sc-name">Scenario name</Label>
            <Input id="sc-name" value={name} placeholder={finalName} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} autoFocus />
          </div>
          <div className="grid gap-2">
            <Label>Starting point</Label>
            <div className="grid grid-cols-2 gap-2">
              <StartCard active={start === "base"} onClick={() => setStart("base")} icon={<Layers className="size-4" />} title="Base case" sub={project?.engine === "corniche" ? "Workbook assumptions" : "Illustrative assumptions"} />
              <StartCard
                active={start === "current"}
                onClick={() => setStart("current")}
                icon={<Copy className="size-4" />}
                title={current ? `Copy ${current.code} — ${current.name}` : "Current scenario"}
                sub={current ? activeLevers(current.levers).map((d) => `${d.short} ${formatLever(d, current.levers[d.key])}`).join(" · ") || "No lever changes" : ""}
                disabled={!current}
              />
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11.5px] font-semibold tracking-wide text-muted-foreground uppercase">
              <Sparkles className="size-3.5 text-gold-deep" /> Stress templates
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SCENARIO_TEMPLATES.filter((t) => {
                // only templates whose levers apply to this project's components
                const a = project?.baseAssumptions;
                if (!a) return true;
                const hotel = t.levers.hotelOccupancyPts !== 0 || t.levers.hotelAdrPct !== 0;
                const office = t.levers.officeRentPct !== 0;
                const exit = t.levers.exitCapBps !== 0;
                const resi = t.levers.resiPricePct !== 0 || t.levers.offPlanSharePts !== 0;
                const hasResi = a.development.gfa > 0 && 1 - a.development.hotelShare - a.development.officeShare > 1e-6;
                return (!hotel || a.hotel.keys > 0) && (!office || a.office.nla > 0) && (!exit || a.hotel.keys > 0 || a.office.nla > 0) && (!resi || hasResi);
              }).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setStart(t.id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left transition",
                    start === t.id ? "border-gold bg-gold-soft/60 ring-1 ring-gold" : "hover:border-gold/50",
                  )}
                >
                  <div className="text-[12px] leading-tight font-semibold">{t.name}</div>
                  <div className="mt-0.5 text-[10.5px] leading-tight text-muted-foreground">{t.description}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sc-desc">Description (optional)</Label>
            <Textarea id="sc-desc" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What does this scenario test?" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => set({ createScenario: null })}>
            Cancel
          </Button>
          <Button onClick={submit} className="bg-gold text-navy-900 hover:bg-gold/85">
            Create &amp; open builder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StartCard({ active, onClick, icon, title, sub, disabled }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string; disabled?: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border p-3 text-left transition disabled:opacity-50",
        active ? "border-navy-800 bg-navy-800/[0.04] ring-1 ring-navy-800" : "hover:border-navy-800/40",
      )}
    >
      <span className="mt-0.5 text-navy-800">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{title}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{sub}</span>
      </span>
    </button>
  );
}
