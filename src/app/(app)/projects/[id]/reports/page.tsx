"use client";

import { Check, Clock, FileText, Lock, Printer, RefreshCw, Sparkles, Star } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Container } from "@/components/kit/container";
import { Provenance } from "@/components/kit/provenance";
import { ReportDocument, SECTIONS, type ReportConfig, type SectionId } from "@/components/report/report-document";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { timeAgo } from "@/lib/format";
import { ROLE_BY_ID } from "@/lib/roles";
import { useApp, type ReportRecord } from "@/lib/store";
import { cn } from "@/lib/utils";

const TEMPLATES = [
  { id: "summary", name: "Investment Summary", sections: ["summary", "overview", "returns", "comparison", "cashflow", "risks", "ai", "assumptions", "provenance"] as SectionId[] },
  { id: "board", name: "Board Memo", sections: ["summary", "returns", "risks", "provenance"] as SectionId[] },
  { id: "pack", name: "Scenario Comparison Pack", sections: ["summary", "comparison", "ai", "assumptions", "provenance"] as SectionId[] },
];

const STEPS = ["Running the financial model", "Comparing scenarios", "Scoring risks & sensitivities", "Drafting AI commentary", "Typesetting the document"];

function ReportsPage() {
  const { project, scenarios, active, role } = useProjectPage();
  const search = useSearchParams();
  const preferred = useApp((s) => (project ? s.preferred[project.id] : undefined));
  const reports = useApp((s) => s.reports);
  const addReport = useApp((s) => s.addReport);
  const roleId = useApp((s) => s.role);

  const [template, setTemplate] = useState("summary");
  const [title, setTitle] = useState("Investment Summary");
  const [audience, setAudience] = useState<ReportConfig["audience"]>("Board");
  const [scenarioId, setScenarioId] = useState<string | undefined>(undefined);
  const [compareIds, setCompareIds] = useState<string[] | undefined>(undefined);
  const [sections, setSections] = useState<SectionId[]>(TEMPLATES[0].sections);
  const [phase, setPhase] = useState<"config" | "generating" | "ready">("config");
  const [step, setStep] = useState(0);
  const [generated, setGenerated] = useState<{ config: ReportConfig; at: Date } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  // On tablet / phone the preview sits below the settings: bring it into view.
  const showPreview = () =>
    requestAnimationFrame(() => {
      const el = previewRef.current;
      if (el && el.getBoundingClientRect().top > window.innerHeight * 0.5) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });

  const defaultScenario = search.get("scenario") ?? preferred ?? active?.id;
  const scId = scenarioId ?? defaultScenario ?? scenarios[0]?.id;
  const cmp = useMemo(() => compareIds ?? scenarios.filter((s) => s.id !== scId).slice(0, 3).map((s) => s.id), [compareIds, scenarios, scId]);

  useEffect(() => {
    if (phase !== "generating") return;
    const finished = step >= STEPS.length;
    const t = setTimeout(() => (finished ? setPhase("ready") : setStep((s) => s + 1)), finished ? 300 : 420);
    return () => clearTimeout(t);
  }, [phase, step]);

  if (!project || !active) return null;
  const sc = scenarios.find((s) => s.id === scId) ?? active;
  const author = roleId ? ROLE_BY_ID[roleId].person : "Platform user";
  const projReports = reports.filter((r) => r.projectId === project.id);

  const generate = () => {
    const config: ReportConfig = { title: title.trim() || "Investment Summary", audience, scenarioId: sc.id, compareIds: cmp, sections };
    setGenerated({ config, at: new Date() });
    setStep(0);
    setPhase("generating");
    showPreview();
    addReport({ projectId: project.id, scenarioId: sc.id, compareIds: cmp, audience, sections, title: config.title });
  };

  const reopen = (r: ReportRecord) => {
    setGenerated({ config: { title: r.title, audience: r.audience, scenarioId: r.scenarioId, compareIds: r.compareIds, sections: r.sections as SectionId[] }, at: new Date(r.createdAt) });
    setPhase("ready");
    showPreview();
  };

  const applyTemplate = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    setTemplate(id);
    setSections(t.sections);
    setTitle(t.name);
  };

  return (
    <Container className="print:p-0">
      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* Configuration */}
        <aside className="no-print space-y-4 xl:sticky xl:top-20 xl:max-h-[calc(100svh-100px)] xl:self-start xl:overflow-y-auto xl:pr-1 scrollbar-thin">
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-navy-900 text-gold">
                <FileText className="size-5" />
              </span>
              <div>
                <div className="text-[15px] font-semibold text-navy-900">Investment report</div>
                <div className="text-[12px] text-muted-foreground">Board-ready in seconds</div>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-2">
                <Label>Template</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => applyTemplate(t.id)}
                      className={cn("rounded-lg border px-2 py-2 text-[11.5px] leading-tight font-medium transition", template === t.id ? "border-navy-800 bg-navy-900 text-white" : "hover:border-gold")}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="r-title">Title</Label>
                <Input id="r-title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Audience</Label>
                <ToggleGroup type="single" value={audience} onValueChange={(v) => v && setAudience(v as ReportConfig["audience"])} variant="outline" size="sm" className="w-full">
                  <ToggleGroupItem value="Board" className="flex-1">
                    Board
                  </ToggleGroupItem>
                  <ToggleGroupItem value="Investment Committee" className="flex-1">
                    IC
                  </ToggleGroupItem>
                  <ToggleGroupItem value="Management" className="flex-1">
                    Management
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="space-y-2">
                <Label>Primary scenario</Label>
                <Select value={sc.id} onValueChange={(v) => setScenarioId(v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scenarios.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                          {s.code}
                        </span>
                        {s.name}
                        {preferred === s.id && <Star className="size-3.5 fill-gold text-gold" />}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {preferred === sc.id && <div className="text-[11.5px] text-gold-deep">★ Preferred scenario selected by the Investment Director</div>}
              </div>
              <div className="space-y-2">
                <Label>Compare against (up to 3)</Label>
                <div className="space-y-1">
                  {scenarios
                    .filter((s) => s.id !== sc.id)
                    .map((s) => {
                      const on = cmp.includes(s.id);
                      return (
                        <label key={s.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[12.5px] hover:bg-muted/60">
                          <Checkbox
                            checked={on}
                            onCheckedChange={(c) => {
                              if (c && cmp.length >= 3) {
                                toast("Up to three comparison scenarios");
                                return;
                              }
                              setCompareIds(c ? [...cmp, s.id] : cmp.filter((x) => x !== s.id));
                            }}
                          />
                          <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                            {s.code}
                          </span>
                          {s.name}
                        </label>
                      );
                    })}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Sections</Label>
                <div className="space-y-1">
                  {SECTIONS.map((s) => {
                    const on = sections.includes(s.id);
                    return (
                      <label key={s.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted/60">
                        <Checkbox className="mt-0.5" checked={on} onCheckedChange={(c) => setSections(c ? SECTIONS.map((x) => x.id).filter((id) => id === s.id || sections.includes(id)) : sections.filter((x) => x !== s.id))} />
                        <span>
                          <span className="block text-[12.5px] font-medium">{s.label}</span>
                          <span className="block text-[11px] text-muted-foreground">{s.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {role.canGenerateReports ? (
              <Button onClick={generate} disabled={phase === "generating" || sections.length === 0} className="mt-5 h-11 w-full gap-2 bg-gold text-[14px] font-semibold text-navy-900 hover:bg-gold/90">
                {phase === "generating" ? <RefreshCw className="animate-spin" /> : <Sparkles />}
                {phase === "ready" ? "Regenerate report" : "Generate report"}
              </Button>
            ) : (
              <div className="mt-5 flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-[12px] text-muted-foreground">
                <Lock className="size-4" /> {role.title} cannot generate reports. Switch to the Investment Director or Board role.
              </div>
            )}
          </div>

          {projReports.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <div className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Generated this session</div>
              <div className="space-y-1">
                {projReports.map((r) => (
                  <button key={r.id} onClick={() => reopen(r)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-muted/60">
                    <FileText className="size-4 shrink-0 text-gold-deep" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium">{r.title}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        Scenario {scenarios.find((s) => s.id === r.scenarioId)?.code ?? "?"} · {r.audience} · {timeAgo(r.createdAt)}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Preview */}
        <div ref={previewRef} className="min-w-0 scroll-mt-20">
          <AnimatePresence mode="wait">
            {phase === "config" && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="no-print grid min-h-[70vh] place-items-center rounded-3xl border border-dashed bg-card/60 p-10 text-center">
                <div className="max-w-md">
                  <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-navy-900 text-gold shadow-xl">
                    <FileText className="size-8" />
                  </div>
                  <h1 className="mt-5 text-[24px] font-semibold tracking-tight text-navy-900">Generate the investment summary</h1>
                  <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
                    Choose a template, the primary scenario and what to compare it with. The report is assembled from the live model, scored risks and AI commentary, and formatted for A4 printing.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <Provenance kind="calculated" />
                    <Provenance kind="ai" />
                    <Provenance kind={project.engine === "corniche" ? "workbook" : "illustrative"} />
                  </div>
                  {role.canGenerateReports && (
                    <Button onClick={generate} className="mt-7 h-11 gap-2 bg-gold px-6 font-semibold text-navy-900 hover:bg-gold/90">
                      <Sparkles /> Generate for Scenario {sc.code}
                    </Button>
                  )}
                </div>
              </motion.div>
            )}
            {phase === "generating" && (
              <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="no-print grid min-h-[70vh] place-items-center rounded-3xl bg-navy-900 p-10 text-white">
                <div className="w-full max-w-md">
                  <div className="flex items-center gap-3">
                    <Sparkles className="size-6 animate-pulse text-gold" />
                    <div className="text-[18px] font-semibold">Preparing “{generated?.config.title}”</div>
                  </div>
                  <Progress value={(step / STEPS.length) * 100} className="mt-6 h-1.5 bg-white/10 [&>div]:bg-gold" />
                  <div className="mt-6 space-y-2.5">
                    {STEPS.map((s, i) => (
                      <div key={s} className={cn("flex items-center gap-3 text-[13.5px] transition-opacity", i > step && "opacity-30")}>
                        <span className={cn("grid size-5 place-items-center rounded-full", i < step ? "bg-positive text-white" : i === step ? "bg-gold/20" : "bg-white/10")}>
                          {i < step ? <Check className="size-3" /> : i === step ? <span className="size-1.5 animate-pulse rounded-full bg-gold" /> : null}
                        </span>
                        {s}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            {phase === "ready" && generated && (
              <motion.div key="ready" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="grid size-7 place-items-center rounded-full bg-positive/10 text-positive">
                      <Check className="size-4" />
                    </span>
                    <span className="font-semibold text-navy-900">{generated.config.title}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="size-3.5" /> {generated.at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setPhase("config")}>
                      Edit configuration
                    </Button>
                    <Button
                      onClick={() => {
                        toast("Opening print dialog", { description: "Choose “Save as PDF” to export." });
                        setTimeout(() => window.print(), 250);
                      }}
                      className="bg-navy-800 text-white hover:bg-navy-700"
                    >
                      <Printer /> Print / Save as PDF
                    </Button>
                  </div>
                </div>
                <div className="rounded-3xl bg-[#e9e6de] p-4 md:p-8 print:bg-white print:p-0">
                  <ReportDocument project={project} scenarios={scenarios} config={generated.config} author={author} date={generated.at} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Container>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ReportsPage />
    </Suspense>
  );
}
