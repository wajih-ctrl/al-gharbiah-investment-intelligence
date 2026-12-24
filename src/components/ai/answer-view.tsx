"use client";

import { ArrowRight, Database, Lightbulb, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { RankBars, RiskList, Tornado, Waterfall } from "@/components/charts/viz";
import { Provenance } from "@/components/kit/provenance";
import type { Answer, AskParams, IntentId } from "@/lib/insights";
import { cn } from "@/lib/utils";

/** Renders **bold** segments. */
export function Rich({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <strong key={i} className="font-semibold text-navy-900">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </span>
  );
}

const THINKING = ["Reading the scenario and assumptions", "Re-running the monthly cash-flow model", "Measuring sensitivities and drivers", "Drafting the explanation"];

export function Thinking({ steps = THINKING }: { steps?: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, steps.length - 1)), 320);
    return () => clearInterval(t);
  }, [steps.length]);
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy-900 text-gold">
        <Sparkles className="size-4 animate-pulse" />
      </span>
      <div className="ai-shimmer flex-1 space-y-1.5 rounded-2xl border bg-card px-4 py-3">
        {steps.slice(0, i + 1).map((s, k) => (
          <motion.div key={s} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} className={cn("flex items-center gap-2 text-[12.5px]", k < i ? "text-muted-foreground" : "text-navy-900")}>
            <span className={cn("size-1.5 rounded-full", k < i ? "bg-positive" : "animate-pulse bg-gold")} />
            {s}
            {k === i && "…"}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function useTyped(text: string, enabled: boolean, speed = 14) {
  const [st, setSt] = useState({ text, n: 0 });
  if (st.text !== text) setSt({ text, n: 0 });
  const typed = st.text === text ? st.n : 0;
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setSt((s) => (s.n >= s.text.length ? s : { ...s, n: s.n + 2 })), speed);
    return () => clearInterval(t);
  }, [text, enabled, speed]);
  const n = enabled ? typed : text.length;
  return { shown: text.slice(0, n), done: n >= text.length };
}

export function AnswerView({
  answer,
  animate = true,
  onFollowUp,
  extraActions,
  compact,
}: {
  answer: Answer;
  animate?: boolean;
  onFollowUp?: (f: { label: string; intent: IntentId; params?: AskParams }) => void;
  extraActions?: ReactNode;
  compact?: boolean;
}) {
  const { shown, done } = useTyped(answer.headline, animate);
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy-900 text-gold shadow">
        <Sparkles className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-4 rounded-2xl border bg-card p-4 shadow-[0_1px_0_rgba(22,28,45,0.04)] md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Provenance kind="ai" />
          <span className="text-[11px] text-muted-foreground">{answer.scenarioLabel}</span>
        </div>
        <p className={cn("text-[16px] leading-snug font-semibold text-navy-900", !done && "ai-caret")}>{shown}</p>
        <AnimatePresence>
          {done && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-4">
              {answer.metrics && answer.metrics.length > 0 && (
                <div className={cn("grid gap-2", compact ? "grid-cols-2" : "grid-cols-2 md:grid-cols-4")}>
                  {answer.metrics.map((m, i) => (
                    <motion.div key={m.label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-xl bg-muted/50 px-3 py-2">
                      <div className="text-[10.5px] tracking-wide text-muted-foreground uppercase">{m.label}</div>
                      <div className="text-[15px] font-semibold text-navy-900 tabular">{m.value}</div>
                      {m.delta && <div className={cn("text-[11px] font-semibold tabular", m.tone === "pos" ? "text-positive" : m.tone === "neg" ? "text-negative" : "text-muted-foreground")}>{m.delta}</div>}
                    </motion.div>
                  ))}
                </div>
              )}
              <div className="space-y-2.5">
                {answer.paragraphs.map((p, i) => (
                  <motion.p key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.12 }} className="text-[13.5px] leading-relaxed text-navy-900/80">
                    <Rich text={p} />
                  </motion.p>
                ))}
              </div>
              {answer.bullets && (
                <ul className="space-y-1.5">
                  {answer.bullets.map((b, i) => (
                    <motion.li key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * 0.08 }} className="flex gap-2 text-[13px] leading-relaxed text-navy-900/80">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-gold" />
                      <Rich text={b} />
                    </motion.li>
                  ))}
                </ul>
              )}
              {answer.recommendations && answer.recommendations.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="rounded-xl border border-gold/40 bg-gold-soft/40 p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-gold-deep uppercase">
                    <Lightbulb className="size-3.5" /> Recommendations & alternatives
                  </div>
                  <ul className="space-y-1.5">
                    {answer.recommendations.map((b, i) => (
                      <li key={i} className="flex gap-2 text-[12.5px] leading-relaxed text-navy-900/80">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-deep" />
                        <Rich text={b} />
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
              {answer.visual && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="rounded-xl border bg-background/60 p-4">
                  {answer.visual.type === "tornado" && <Tornado rows={answer.visual.rows} base={answer.visual.base} compact={compact} />}
                  {answer.visual.type === "attribution" && <Waterfall base={answer.visual.base} final={answer.visual.final} steps={answer.visual.steps} baseLabel={answer.visual.baseLabel} finalLabel={answer.visual.finalLabel} />}
                  {answer.visual.type === "bars" && <RankBars items={answer.visual.items} format={answer.visual.format} reference={answer.visual.reference} referenceLabel={answer.visual.referenceLabel} />}
                  {answer.visual.type === "risks" && <RiskList risks={answer.visual.risks.slice(0, compact ? 4 : 7)} compact={compact} />}
                </motion.div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Database className="size-3.5 shrink-0" />
                  <span className="truncate">{answer.sources[0]}</span>
                </div>
                {extraActions}
              </div>
              {onFollowUp && answer.followUps.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {answer.followUps.map((f) => (
                    <button
                      key={f.label}
                      onClick={() => onFollowUp(f)}
                      className="group flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-[12px] font-medium text-navy-900 transition hover:border-gold hover:bg-gold-soft/40"
                    >
                      {f.label}
                      <ArrowRight className="size-3 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-gold-deep" />
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
