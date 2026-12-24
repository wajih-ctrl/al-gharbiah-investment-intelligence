"use client";

import {
  ArrowUp,
  Building,
  ChartBar,
  Copy,
  Gauge,
  Hotel,
  Landmark,
  Lightbulb,
  Plus,
  Presentation,
  Scale,
  Sparkles,
  Timer,
  TrendingDown,
  TriangleAlert,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnswerView, Thinking } from "@/components/ai/answer-view";
import { Container } from "@/components/kit/container";
import { Provenance } from "@/components/kit/provenance";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ask, route, SUGGESTED, suggestedFor, type Answer, type AskParams, type IntentId } from "@/lib/insights";
import { ZERO_LEVERS } from "@/lib/levers";
import { useApp } from "@/lib/store";
import { useUi, type ChatMsg } from "@/lib/ui";
import { cn } from "@/lib/utils";

const ICON: Partial<Record<IntentId, typeof Lightbulb>> = {
  drivers: Gauge,
  construction: Building,
  prices: TrendingDown,
  best: ChartBar,
  risks: TriangleAlert,
  explain: Scale,
  hotel: Hotel,
  financing: Landmark,
  exit: Lightbulb,
  delay: Timer,
  board: Presentation,
};

const uid = () => Math.random().toString(36).slice(2, 10);

function InsightsPage() {
  const { project, scenarios, active } = useProjectPage();
  const search = useSearchParams();
  const router = useRouter();
  const chats = useUi((s) => s.chats);
  const setUi = useUi((s) => s.set);
  const createScenario = useApp((s) => s.createScenario);
  const role = useApp((s) => s.role);
  const [focusId, setFocusId] = useState<string | undefined>(undefined);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const handled = useRef<string | null>(null);

  const msgs: ChatMsg[] = project ? (chats[project.id] ?? []) : [];
  const focus = scenarios.find((s) => s.id === focusId) ?? active;

  const push = (m: ChatMsg) => {
    if (!project) return;
    const cur = useUi.getState().chats[project.id] ?? [];
    setUi({ chats: { ...useUi.getState().chats, [project.id]: [...cur, m] } });
  };

  const run = (intent: IntentId, params: AskParams | undefined, question: string) => {
    if (!project || !focus || pending) return;
    push({ id: uid(), role: "user", text: question });
    setPending(true);
    const answer = ask({ project, scenarios, focus }, intent, params, question);
    setTimeout(() => {
      push({ id: uid(), role: "ai", answer, animate: true });
      setPending(false);
    }, 1350);
  };

  const submit = () => {
    const q = text.trim();
    if (!q || !project || !focus) return;
    const { intent, params } = route(q, { project, scenarios, focus });
    setText("");
    run(intent, params, q);
  };

  // deep link: ?ask=intent&pct=..
  useEffect(() => {
    const intent = search.get("ask") as IntentId | null;
    if (!intent || !project || !focus) return;
    const key = search.toString();
    if (handled.current === key) return;
    handled.current = key;
    const pct = search.get("pct");
    const s = SUGGESTED.find((x) => x.intent === intent);
    run(intent, pct ? { pct: parseFloat(pct) } : s?.params, s?.label ?? intent);
    router.replace(`/projects/${project.id}/insights`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, project?.id, focus?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs.length, pending]);

  if (!project || !focus) return null;

  const scenarioFromAnswer = (a: Answer) => {
    const pct = a.params?.pct;
    const p =
      a.intent === "construction"
        ? { constructionCostPct: focus.levers.constructionCostPct + (pct ?? 10) }
        : a.intent === "prices"
          ? { resiPricePct: focus.levers.resiPricePct + (pct ?? -10) }
          : a.intent === "delay"
            ? { delayMonths: focus.levers.delayMonths + 6 }
            : null;
    if (!p) return;
    const id = createScenario({ projectId: project.id, name: a.intent === "construction" ? "Construction cost stress" : a.intent === "prices" ? "Price sensitivity" : "Programme delay", description: `Created from AI analyst: “${a.question}”`, levers: { ...ZERO_LEVERS, ...focus.levers, ...p }, overrides: focus.overrides });
    toast.success("Scenario created from analysis");
    router.push(`/projects/${project.id}/scenarios?s=${id}`);
  };

  const canCreate = role !== "board";

  return (
    <Container className="space-y-0">
      <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="overflow-hidden rounded-2xl bg-navy-900 p-5 text-white">
            <div className="flex items-center gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-gold/15 text-gold">
                <Sparkles className="size-5" />
              </span>
              <div>
                <div className="text-[14px] font-semibold">AI Financial Analyst</div>
                <div className="text-[11.5px] text-white/50">Answers from the live model</div>
              </div>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="text-[10.5px] tracking-wide text-white/45 uppercase">Answering for</div>
              <Select value={focus.id} onValueChange={(v) => setFocusId(v)}>
                <SelectTrigger className="h-10 w-full border-white/15 bg-white/[0.06] text-white [&_svg]:text-white/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {scenarios.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                        {s.code}
                      </span>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="mt-4 text-[11.5px] leading-relaxed text-white/50">
              Simulated AI: every answer is computed by re-running the {project.engine === "corniche" ? "validated" : "illustrative"} engine — sensitivities, break-evens and attributions — then worded automatically. No data leaves the browser.
            </p>
          </div>

          <div className="rounded-2xl border bg-card p-3">
            <div className="px-2 pt-1 pb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Suggested questions</div>
            <div className="space-y-0.5">
              {suggestedFor(project, scenarios.length).map((s) => {
                const Icon = ICON[s.intent] ?? Lightbulb;
                return (
                  <button
                    key={s.label}
                    disabled={pending}
                    onClick={() => run(s.intent, s.params, s.label)}
                    className="flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left text-[12.5px] leading-snug text-navy-900 transition hover:bg-gold-soft/40 disabled:opacity-50"
                  >
                    <Icon className="mt-0.5 size-4 shrink-0 text-gold-deep" />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        <div className="flex min-h-[calc(100svh-260px)] min-w-0 flex-col">
          <div className="flex-1 space-y-5 pb-6">
            {msgs.length === 0 && !pending && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border bg-card p-8 text-center md:p-12">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-navy-900 text-gold shadow-lg">
                  <Sparkles className="size-7" />
                </div>
                <h1 className="mt-5 text-[26px] font-semibold tracking-tight text-navy-900">Ask anything about {project.name}</h1>
                <p className="mx-auto mt-2 max-w-lg text-[14px] text-muted-foreground">
                  Returns, drivers, risks, scenarios — in plain language, with the numbers behind every statement. Currently answering for{" "}
                  <span className="font-semibold text-navy-900">
                    Scenario {focus.code} — {focus.name}
                  </span>
                  .
                </p>
                <div className="mx-auto mt-7 grid max-w-2xl gap-3 sm:grid-cols-2">
                  {suggestedFor(project, scenarios.length).slice(0, 4).map((s) => {
                    const Icon = ICON[s.intent] ?? Lightbulb;
                    return (
                      <button
                        key={s.label}
                        onClick={() => run(s.intent, s.params, s.label)}
                        className="group flex items-start gap-3 rounded-2xl border bg-background p-4 text-left transition hover:-translate-y-0.5 hover:border-gold hover:shadow-md"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold-deep">
                          <Icon className="size-4" />
                        </span>
                        <span className="text-[13px] leading-snug font-medium text-navy-900">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-6 flex justify-center">
                  <Provenance kind="ai" />
                </div>
              </motion.div>
            )}

            {msgs.map((m) =>
              m.role === "user" ? (
                <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-md bg-navy-800 px-4 py-2.5 text-[13.5px] text-white shadow">{m.text}</div>
                </motion.div>
              ) : (
                <AnswerView
                  key={m.id}
                  answer={m.answer}
                  animate={m.animate}
                  onFollowUp={(f) => run(f.intent, f.params, f.label)}
                  extraActions={
                    <div className="flex items-center gap-1">
                      {canCreate && ["construction", "prices", "delay"].includes(m.answer.intent) && (
                        <Button size="xs" variant="outline" onClick={() => scenarioFromAnswer(m.answer)}>
                          <Plus /> Create scenario
                        </Button>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          const t = [m.answer.headline, ...m.answer.paragraphs, ...(m.answer.bullets ?? []).map((b) => `• ${b}`), ...(m.answer.recommendations?.length ? ["Recommendations & alternatives", ...m.answer.recommendations.map((b) => `• ${b}`)] : [])].join("\n\n").replace(/\*\*/g, "");
                          navigator.clipboard?.writeText(t);
                          toast.success("Answer copied to clipboard");
                        }}
                      >
                        <Copy /> Copy
                      </Button>
                    </div>
                  }
                />
              ),
            )}
            {pending && <Thinking />}
            <div ref={endRef} />
          </div>

          <div className="sticky bottom-0 z-10 -mx-1 bg-gradient-to-t from-background via-background to-background/0 px-1 pt-4 pb-4">
            <div className="flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-[0_10px_40px_-20px_rgba(22,28,45,0.45)] focus-within:border-gold">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                rows={1}
                placeholder={`Ask about ${project.name} — e.g. “What if construction costs rise 15%?” or “Explain A vs C”`}
                className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-3 py-2.5 text-[14px] outline-none placeholder:text-muted-foreground"
              />
              {msgs.length > 0 && (
                <Button variant="ghost" size="icon" onClick={() => setUi({ chats: { ...chats, [project.id]: [] } })} aria-label="Clear conversation" title="Clear conversation">
                  <Trash2 className="text-muted-foreground" />
                </Button>
              )}
              <Button size="icon-lg" onClick={submit} disabled={!text.trim() || pending} className={cn("rounded-xl bg-navy-800 text-white hover:bg-navy-700")} aria-label="Send">
                <ArrowUp />
              </Button>
            </div>
            <div className="mt-1.5 text-center text-[10.5px] text-muted-foreground">Simulated AI for demonstration · figures come from the platform engine · not investment advice</div>
          </div>
        </div>
      </div>
    </Container>
  );
}

export default function Page() {
  return (
    <Suspense>
      <InsightsPage />
    </Suspense>
  );
}
