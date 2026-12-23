import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";

export function JourneyStrip({ projectId }: { projectId: string }) {
  const steps = [
    { n: 1, t: "Adjust assumptions", d: "Edit inputs by group", href: `/projects/${projectId}/model` },
    { n: 2, t: "View impact", d: "Costs, revenue & cash flow", href: `/projects/${projectId}/cashflow` },
    { n: 3, t: "Build scenarios", d: "Stress-test the case", href: `/projects/${projectId}/scenarios` },
    { n: 4, t: "Compare scenarios", d: "Select the preferred case", href: `/projects/${projectId}/compare` },
    { n: 5, t: "Ask the AI analyst", d: "Explain the numbers", href: `/projects/${projectId}/insights` },
    { n: 6, t: "Generate summary", d: "Board-ready report", href: `/projects/${projectId}/reports` },
  ];
  return (
    <div className="rounded-2xl bg-navy-900 p-5 text-white">
      <div className="mb-4 flex items-center gap-2 text-[12px] font-semibold tracking-[0.16em] text-gold uppercase">
        <Sparkles className="size-4" /> Decision journey
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        {steps.map((s) => (
          <Link key={s.n} href={s.href} className="group rounded-xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-gold/50 hover:bg-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="grid size-6 place-items-center rounded-full bg-gold/15 text-[11px] font-bold text-gold">{s.n}</span>
              <ArrowRight className="size-4 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-gold" />
            </div>
            <div className="mt-2 text-[13px] font-semibold">{s.t}</div>
            <div className="text-[11.5px] text-white/50">{s.d}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
