"use client";

import { ArrowLeft, ArrowRight, Briefcase, Building2, Check, FlaskConical, Hotel, House, Layers, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Container } from "@/components/kit/container";
import { MetricValue } from "@/components/kit/kpi";
import { PageHeader } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { NumField } from "@/components/project/num-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectType } from "@/lib/data/projects";
import { runSimpleModel } from "@/lib/engine/simple";
import { num, pct, sar } from "@/lib/format";
import { buildAssumptions, COVER_CHOICES, DEFAULT_FORM, derive, toProject, TYPE_PRESETS, type NewProjectForm } from "@/lib/new-project";
import { useRole } from "@/lib/results";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const TYPES: { id: ProjectType; icon: typeof House; desc: string }[] = [
  { id: "Mixed-use", icon: Layers, desc: "Apartments + hotel + offices" },
  { id: "Residential", icon: House, desc: "Villas or apartments for sale" },
  { id: "Commercial", icon: Briefcase, desc: "Offices for lease, sold at exit" },
  { id: "Hospitality", icon: Hotel, desc: "Operated hotel, sold at exit" },
];

const STEPS = ["Basics", "Site & components", "Costs & revenue", "Financing & review"];
const CITIES = ["Jeddah", "Riyadh", "Makkah", "Madinah", "Taif", "Dammam", "Al Khobar", "AlUla", "NEOM"];

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-[12.5px]">{label}</Label>
      {children}
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

export default function NewProjectPage() {
  const router = useRouter();
  const role = useRole();
  const projects = useApp((s) => s.projects);
  const addProject = useApp((s) => s.addProject);
  const [f, setF] = useState<NewProjectForm>(DEFAULT_FORM);
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const set = <K extends keyof NewProjectForm>(k: K, v: NewProjectForm[K]) => setF((x) => ({ ...x, [k]: v }));

  const d = derive(f);
  const preview = useMemo(() => runSimpleModel(buildAssumptions(f)), [f]);
  const m = preview.metrics;
  const hasResi = d.resiShare > 0;
  const hasHotel = d.hotelShare > 0;
  const hasOffice = d.officeShare > 0;
  const nameOk = f.name.trim().length >= 2;

  const chooseType = (t: ProjectType) => setF((x) => ({ ...x, ...TYPE_PRESETS[t], type: t }));

  const next = () => {
    if (step === 0 && !nameOk) {
      setTouched(true);
      toast.error("Give the project a name to continue");
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const create = () => {
    if (!nameOk) {
      setStep(0);
      setTouched(true);
      return;
    }
    const p = toProject(f, projects.map((x) => x.id));
    addProject(p);
    toast.success(`${p.name} created`, { description: "A base case scenario was generated with the illustrative model." });
    router.push(`/projects/${p.id}`);
  };

  if (!role.canManageScenarios) {
    return (
      <Container>
        <PageHeader title="Create new project" description={`${role.title} has read-only access. Switch to the Investment Director, Financial Analyst or Administrator role to create projects.`} />
      </Container>
    );
  }

  return (
    <Container className="space-y-6">
      <PageHeader
        eyebrow="New project"
        title="Create a new project"
        description="Set up an illustrative feasibility model in four steps. New projects use the simplified illustrative engine — they do not inherit the Al Corniche workbook formulas."
      />

      {/* Stepper */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <button
            key={s}
            onClick={() => (i <= step || nameOk ? setStep(i) : setTouched(true))}
            className={cn(
              "flex items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-[13px] font-medium transition",
              i === step ? "border-navy-800 bg-navy-900 text-white" : i < step ? "border-gold/50 bg-gold-soft/40 text-navy-900" : "bg-card text-muted-foreground",
            )}
          >
            <span className={cn("grid size-6 place-items-center rounded-full text-[11px] font-bold", i === step ? "bg-gold text-navy-900" : i < step ? "bg-gold text-navy-900" : "bg-muted")}>{i < step ? <Check className="size-3.5" /> : i + 1}</span>
            {s}
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 rounded-2xl border bg-card p-6">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-6">
              {step === 0 && (
                <>
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field label="Project name" className="md:col-span-2">
                      <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Al Hamra Residences" aria-invalid={touched && !nameOk} autoFocus className="h-10 text-[15px]" />
                      {touched && !nameOk && <div className="text-[11.5px] text-negative">A project name is required.</div>}
                    </Field>
                    <Field label="City">
                      <Select value={f.city} onValueChange={(v) => set("city", v)}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CITIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="District / location">
                      <Input value={f.district} onChange={(e) => set("district", e.target.value)} placeholder="e.g. Al Shati" />
                    </Field>
                  </div>
                  <Field label="Project type" hint="Choosing a type loads sensible illustrative defaults you can change in the next steps.">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {TYPES.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => chooseType(t.id)}
                          className={cn("flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition", f.type === t.id ? "border-navy-800 bg-navy-900 text-white shadow-lg" : "hover:border-gold")}
                        >
                          <t.icon className={cn("size-5", f.type === t.id ? "text-gold" : "text-navy-800/60")} />
                          <span className="text-[13.5px] font-semibold">{t.id}</span>
                          <span className={cn("text-[11.5px] leading-snug", f.type === t.id ? "text-white/60" : "text-muted-foreground")}>{t.desc}</span>
                        </button>
                      ))}
                    </div>
                  </Field>
                  <div className="grid gap-5 md:grid-cols-2">
                    <Field label="Investment period" hint="Design year + construction + hold until exit">
                      <NumField value={f.investmentPeriod} onCommit={(v) => set("investmentPeriod", Math.round(v))} min={4} max={12} step={1} suffix="years" />
                    </Field>
                    <Field label="Start year">
                      <NumField value={f.startYear} onCommit={(v) => set("startYear", Math.round(v))} min={2026} max={2032} step={1} />
                    </Field>
                  </div>
                  <Field label="Description (optional)">
                    <Textarea rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Vision, positioning and target market…" />
                  </Field>
                  <Field label="Cover image">
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {COVER_CHOICES.map((src) => (
                        <button key={src} onClick={() => set("image", src)} className={cn("relative aspect-[4/3] overflow-hidden rounded-lg ring-offset-2 transition", f.image === src ? "ring-2 ring-gold" : "opacity-70 hover:opacity-100")}>
                          <img src={src} alt="" className="h-full w-full object-cover" />
                          {f.image === src && (
                            <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-gold text-navy-900">
                              <Check className="size-3" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </Field>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="grid gap-5 md:grid-cols-3">
                    <Field label="Land area">
                      <NumField value={f.landArea} onCommit={(v) => set("landArea", v)} min={1000} max={1000000} step={1000} suffix="sqm" />
                    </Field>
                    <Field label="Floor area ratio" hint={`GFA ${num(d.gfa)} sqm`}>
                      <NumField value={f.far} onCommit={(v) => set("far", v)} min={0.2} max={12} step={0.1} suffix="x" />
                    </Field>
                    <Field label="Construction period">
                      <NumField value={f.constructionMonths} onCommit={(v) => set("constructionMonths", Math.round(v))} min={12} max={60} step={3} suffix="months" />
                    </Field>
                  </div>
                  <div className="space-y-4 rounded-xl border p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-semibold text-navy-900">Component mix (share of GFA)</div>
                      <div className="text-[11.5px] text-muted-foreground">Residential takes the remainder</div>
                    </div>
                    <div className="flex h-3 overflow-hidden rounded-full">
                      <div className="bg-gold" style={{ width: `${d.resiShare * 100}%` }} />
                      <div className="bg-mint-deep" style={{ width: `${d.hotelShare * 100}%` }} />
                      <div className="bg-navy-800" style={{ width: `${d.officeShare * 100}%` }} />
                    </div>
                    <div className="grid gap-5 md:grid-cols-3">
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12.5px]">
                          <span className="flex items-center gap-1.5 font-medium">
                            <span className="size-2 rounded-sm bg-gold" /> Residential
                          </span>
                          <span className="font-semibold tabular">{pct(d.resiShare, 0)}</span>
                        </div>
                        <div className="text-[11.5px] text-muted-foreground">{hasResi ? `${num(d.units)} units` : "None"}</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12.5px]">
                          <span className="flex items-center gap-1.5 font-medium">
                            <span className="size-2 rounded-sm bg-mint-deep" /> Hotel
                          </span>
                          <span className="font-semibold tabular">{f.hotelPct}%</span>
                        </div>
                        <Slider value={[f.hotelPct]} min={0} max={100} step={1} onValueChange={(v) => set("hotelPct", Math.min(v[0], 100 - f.officePct))} />
                        <div className="text-[11.5px] text-muted-foreground">{hasHotel ? `≈ ${d.keys} keys` : "None"}</div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-[12.5px]">
                          <span className="flex items-center gap-1.5 font-medium">
                            <span className="size-2 rounded-sm bg-navy-800" /> Offices
                          </span>
                          <span className="font-semibold tabular">{f.officePct}%</span>
                        </div>
                        <Slider value={[f.officePct]} min={0} max={100} step={1} onValueChange={(v) => set("officePct", Math.min(v[0], 100 - f.hotelPct))} />
                        <div className="text-[11.5px] text-muted-foreground">{hasOffice ? `≈ ${num(d.nla)} sqm NLA` : "None"}</div>
                      </div>
                    </div>
                  </div>
                  {hasResi && (
                    <div className="grid gap-5 md:grid-cols-2">
                      <Field label="Average unit size">
                        <NumField value={f.unitSize} onCommit={(v) => set("unitSize", v)} min={50} max={800} step={10} suffix="sqm" />
                      </Field>
                      <Field label="Units sold off-plan">
                        <NumField value={f.offPlanShare} onCommit={(v) => set("offPlanShare", v)} min={0} max={100} step={5} suffix="%" />
                      </Field>
                    </div>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <div>
                    <div className="mb-3 text-[12px] font-semibold tracking-[0.12em] text-gold-deep uppercase">Development costs</div>
                    <div className="grid gap-5 md:grid-cols-2">
                      <Field label="Land value" hint={`${sar(f.landRate * f.landArea)} contributed as equity`}>
                        <NumField value={f.landRate} onCommit={(v) => set("landRate", v)} min={100} max={50000} step={100} suffix="SAR/sqm" />
                      </Field>
                      {hasResi && (
                        <Field label="Residential construction">
                          <NumField value={f.resiCost} onCommit={(v) => set("resiCost", v)} min={1500} max={12000} step={100} suffix="SAR/sqm" />
                        </Field>
                      )}
                      {hasHotel && (
                        <Field label="Hotel construction">
                          <NumField value={f.hotelCost} onCommit={(v) => set("hotelCost", v)} min={4000} max={30000} step={250} suffix="SAR/sqm" />
                        </Field>
                      )}
                      {hasOffice && (
                        <Field label="Office construction">
                          <NumField value={f.officeCost} onCommit={(v) => set("officeCost", v)} min={2000} max={10000} step={100} suffix="SAR/sqm" />
                        </Field>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="mb-3 text-[12px] font-semibold tracking-[0.12em] text-gold-deep uppercase">Revenue</div>
                    <div className="grid gap-5 md:grid-cols-2">
                      {hasResi && (
                        <Field label="Selling price (first year)">
                          <NumField value={f.salePrice} onCommit={(v) => set("salePrice", v)} min={2000} max={50000} step={250} suffix="SAR/sqm" />
                        </Field>
                      )}
                      {hasHotel && (
                        <>
                          <Field label="Hotel ADR">
                            <NumField value={f.adr} onCommit={(v) => set("adr", v)} min={200} max={5000} step={25} suffix="SAR" />
                          </Field>
                          <Field label="Stabilised occupancy" hint="Ramps up over the first two years">
                            <NumField value={f.occupancy} onCommit={(v) => set("occupancy", v)} min={30} max={95} step={1} suffix="%" />
                          </Field>
                        </>
                      )}
                      {hasOffice && (
                        <Field label="Office rent">
                          <NumField value={f.rent} onCommit={(v) => set("rent", v)} min={300} max={5000} step={50} suffix="SAR/sqm/yr" />
                        </Field>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-xl bg-muted/50 px-4 py-3 text-[12px] text-muted-foreground">
                    <FlaskConical className="mt-0.5 size-4 shrink-0 text-gold-deep" />
                    Soft costs (design 5%, contingency 5%, other 4%, marketing 3%, DMF 6% of hard cost), parking and landscaping are added automatically using illustrative ratios.
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="grid gap-5 md:grid-cols-3">
                    <Field label="Cash equity" hint="In addition to land contributed in kind">
                      <NumField value={f.cashEquity} onCommit={(v) => set("cashEquity", v)} min={0} max={2000} step={5} suffix="SAR M" />
                    </Field>
                    <Field label="Borrowing rate" hint="All-in (SAIBOR + margin)">
                      <NumField value={f.interestRate} onCommit={(v) => set("interestRate", v)} min={3} max={15} step={0.25} suffix="%" />
                    </Field>
                    <Field label="Exit cap rate" hint="Applied to hotel & office NOI">
                      <NumField value={f.exitCap} onCommit={(v) => set("exitCap", v)} min={4} max={12} step={0.25} suffix="%" />
                    </Field>
                  </div>
                  <div className="overflow-hidden rounded-xl border">
                    <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-3">
                      <img src={f.image} alt="" className="size-12 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-navy-900">{f.name || "Untitled project"}</div>
                        <div className="text-[12px] text-muted-foreground">
                          {f.type} · {f.district ? `${f.district}, ` : ""}
                          {f.city} · {f.startYear}–{f.startYear + f.investmentPeriod - 1}
                        </div>
                      </div>
                      <Provenance kind="illustrative" className="ml-auto" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 p-4 text-[12.5px] md:grid-cols-4">
                      {[
                        ["Land", `${num(f.landArea)} sqm`],
                        ["GFA", `${num(d.gfa)} sqm`],
                        ["Units", hasResi ? num(d.units) : "—"],
                        ["Hotel keys", hasHotel ? num(d.keys) : "—"],
                        ["Office NLA", hasOffice ? `${num(d.nla)} sqm` : "—"],
                        ["Construction", `${f.constructionMonths} months`],
                        ["Cash equity", `SAR ${f.cashEquity} M`],
                        ["Borrowing", `${f.interestRate.toFixed(2)}%`],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <div className="text-muted-foreground">{k}</div>
                          <div className="font-semibold tabular">{v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between border-t pt-5">
            <Button variant="ghost" onClick={() => (step === 0 ? router.push("/projects") : setStep(step - 1))}>
              <ArrowLeft /> {step === 0 ? "Cancel" : "Back"}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={next} className="bg-navy-800 text-white hover:bg-navy-700">
                Continue <ArrowRight />
              </Button>
            ) : (
              <Button onClick={create} className="h-10 bg-gold px-5 font-semibold text-navy-900 hover:bg-gold/90">
                <Sparkles /> Create project
              </Button>
            )}
          </div>
        </div>

        {/* Live preview */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="overflow-hidden rounded-2xl bg-navy-900 text-white shadow-xl">
            <div className="relative h-28">
              <img src={f.image} alt="" className="h-full w-full object-cover opacity-50" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-900 to-transparent" />
              <div className="absolute bottom-3 left-5">
                <div className="text-[11px] tracking-[0.16em] text-gold uppercase">Live feasibility preview</div>
                <div className="text-[17px] font-semibold">{f.name || "Untitled project"}</div>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <div className="text-[10.5px] tracking-wide text-white/50 uppercase">Equity IRR</div>
                <div className="text-[40px] leading-none font-semibold text-gold">
                  <MetricValue value={m.equityIrr} format="pct" digits={1} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                {(
                  [
                    ["Project IRR", m.projectIrr, "pct"],
                    ["NPV @ 10%", m.npv, "sarM"],
                    ["Dev. cost", m.totalDevelopmentCost, "sarM"],
                    ["Peak debt", m.peakDebt, "sarM"],
                    ["Equity multiple", m.moic, "x"],
                    ["Inflows", m.totalInflows, "sarM"],
                  ] as const
                ).map(([k, v, fm]) => (
                  <div key={k} className="rounded-lg bg-white/[0.05] px-3 py-2">
                    <div className="text-[10px] tracking-wide text-white/45 uppercase">{k}</div>
                    <div className="text-[15px] font-semibold">
                      <MetricValue value={v} format={fm} digits={fm === "pct" ? 1 : undefined} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-gold/30 bg-gold/10 px-3 py-2.5 text-[11.5px] leading-relaxed text-white/75">
                <FlaskConical className="mt-0.5 size-4 shrink-0 text-gold" />
                Simplified illustrative model: straight-line construction, even off-plan collections, stabilised operations. Not the Al Corniche workbook logic.
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border bg-card px-4 py-3 text-[12px] text-muted-foreground">
            <Building2 className="size-4 text-gold-deep" /> Appears in the project list with a base case you can stress-test.
          </div>
        </aside>
      </div>
    </Container>
  );
}
