"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RankBars } from "@/components/charts/viz";
import { Rich } from "@/components/ai/answer-view";
import { BRAND_IMAGES, type Project, type Scenario } from "@/lib/data/projects";
import { riskRegister, tornado } from "@/lib/analysis";
import { fieldDisplay, num, pct, sar } from "@/lib/format";
import { ask, leverSummary } from "@/lib/insights";
import { drivers as driversOf, fieldChanges, irrelevantMetric } from "@/lib/changes";
import type { MetricKey } from "@/lib/metrics";

/** Metrics shown when several scenarios share one A4 page. */
const REPORT_KEYS: MetricKey[] = ["equityIrr", "projectIrr", "npv", "moic", "roi", "paybackMonth", "totalSalesRevenue", "totalNoi", "terminalValue", "netProfit", "totalDevelopmentCost", "peakDebt", "loanToCost", "totalInterest", "incentive"];
import { COMPARE_ROWS, fmtDelta, fmtMetric, METRICS } from "@/lib/metrics";
import { baseResult, scenarioAssumptions, scenarioResult } from "@/lib/results";
import { costBuildUp } from "@/lib/series";
import { cn } from "@/lib/utils";

export type SectionId = "summary" | "overview" | "returns" | "comparison" | "cashflow" | "risks" | "ai" | "assumptions" | "provenance";

export const SECTIONS: { id: SectionId; label: string; desc: string }[] = [
  { id: "summary", label: "Executive summary", desc: "Investment case, returns, indicative view" },
  { id: "overview", label: "Project overview", desc: "Components, programme, cost build-up" },
  { id: "returns", label: "Key financial metrics", desc: "Returns, value and funding" },
  { id: "comparison", label: "Scenario comparison", desc: "Variances against the reference" },
  { id: "cashflow", label: "Financing & cash flow", desc: "Annual cash flow and debt" },
  { id: "risks", label: "Risks & mitigations", desc: "Scored risk register" },
  { id: "ai", label: "AI commentary", desc: "Drivers & sensitivity narrative" },
  { id: "assumptions", label: "Assumptions appendix", desc: "Key inputs and scenario levers" },
  { id: "provenance", label: "Data provenance", desc: "Sources and validation statement" },
];

export interface ReportConfig {
  title: string;
  audience: "Board" | "Investment Committee" | "Management";
  scenarioId: string;
  compareIds: string[];
  sections: SectionId[];
}

function Page({ children, className, n, total, title }: { children: ReactNode; className?: string; n: number; total: number; title: string }) {
  return (
    <div className={cn("report-page relative mx-auto flex w-[794px] shrink-0 flex-col bg-white text-[#1b2238] shadow-[0_20px_60px_-30px_rgba(22,28,45,0.5)] ring-1 ring-black/5", className)} style={{ aspectRatio: "210 / 297" }}>
      <div className="flex-1 px-[52px] pt-[44px] pb-6">{children}</div>
      <div className="flex items-center justify-between border-t border-[#e8e4da] px-[52px] py-3 text-[9px] tracking-wide text-[#6d758f] uppercase">
        <span>Al Gharbiah · {title}</span>
        <span>Confidential · prototype output</span>
        <span>
          {n} / {total}
        </span>
      </div>
    </div>
  );
}

function H({ children, kicker }: { children: ReactNode; kicker?: string }) {
  return (
    <div className="mb-4">
      {kicker && <div className="text-[9.5px] font-bold tracking-[0.2em] text-[#b8892a] uppercase">{kicker}</div>}
      <h2 className="text-[20px] leading-tight font-semibold tracking-tight text-[#161c2d]">{children}</h2>
      <div className="mt-2 h-[2px] w-10 bg-[#dbb357]" />
    </div>
  );
}

export function ReportDocument({ project, scenarios, config, author, date }: { project: Project; scenarios: Scenario[]; config: ReportConfig; author: string; date: Date }) {
  const sc = scenarios.find((s) => s.id === config.scenarioId) ?? scenarios[0];
  const r = scenarioResult(project, sc);
  const m = r.metrics;
  const base = baseResult(project);
  const a = scenarioAssumptions(project, sc);
  const compare = [sc, ...config.compareIds.map((id) => scenarios.find((s) => s.id === id)).filter((x): x is Scenario => !!x && x.id !== sc.id)];
  const cmpRes = Object.fromEntries(compare.map((s) => [s.id, scenarioResult(project, s)]));
  const board = ask({ project, scenarios, focus: sc }, "board");
  const drivers = ask({ project, scenarios, focus: sc }, "drivers");
  const risks = riskRegister(r, base, project, sc);
  const torn = tornado(project, sc).slice(0, 5);
  const costs = costBuildUp(r, a.development.gfa, a.financing.alGharbiahEquity + a.financing.otherInvestorEquity);
  const has = (id: SectionId) => config.sections.includes(id);
  const validated = project.engine === "corniche";
  const hasHotel = project.baseAssumptions.hotel.keys > 0;
  const hasOffice = project.baseAssumptions.office.nla > 0;
  const hasResi = 1 - project.baseAssumptions.development.hotelShare - project.baseAssumptions.development.officeShare > 1e-6;
  const scChanges = fieldChanges(project, sc);
  const scDrivers = driversOf(project, sc).items;
  const dateStr = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const pages: ReactNode[] = [];

  // Cover
  pages.push(
    <div key="cover" className="report-page relative mx-auto flex w-[794px] shrink-0 flex-col overflow-hidden bg-[#161c2d] text-white shadow-[0_20px_60px_-30px_rgba(22,28,45,0.5)]" style={{ aspectRatio: "210 / 297" }}>
      <img src={project.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0d1220]/70 via-[#161c2d]/70 to-[#0d1220]" />
      <div className="relative flex flex-1 flex-col px-[56px] py-[52px]">
        <img src={BRAND_IMAGES.logo} alt="Al Gharbiah" className="h-11 w-auto self-start" />
        <div className="mt-auto">
          <div className="text-[10px] font-bold tracking-[0.28em] text-[#dbb357] uppercase">{config.audience} · Investment paper</div>
          <h1 className="mt-3 text-[40px] leading-[1.05] font-semibold tracking-tight">{config.title}</h1>
          <div className="mt-3 text-[18px] text-white/80">
            {project.name} <span className="text-white/40">·</span> {project.location}
          </div>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              ["Equity IRR", pct(m.equityIrr, 1)],
              ["NPV @ 10%", sar(m.npv)],
              ["Equity multiple", fmtMetric(m.moic, "x")],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-white/15 bg-white/5 px-4 py-3">
                <div className="text-[9px] tracking-[0.16em] text-white/50 uppercase">{k}</div>
                <div className="mt-1 text-[22px] font-semibold text-[#e9c977]">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-10 flex items-end justify-between border-t border-white/15 pt-5 text-[11px] text-white/60">
            <div>
              <div>
                Scenario {sc.code} — {sc.name}
              </div>
              <div>
                Prepared by {author} · {dateStr}
              </div>
            </div>
            <div className="text-right text-[9px] tracking-[0.2em] uppercase">Confidential</div>
          </div>
        </div>
      </div>
    </div>,
  );

  const body: { key: string; node: ReactNode }[] = [];

  if (has("summary")) {
    body.push({
      key: "summary",
      node: (
        <>
          <H kicker="01 · Executive summary">{board.headline}</H>
          <div className="space-y-3 text-[11.5px] leading-[1.6] text-[#2d3550]">
            {board.paragraphs.map((p, i) => (
              <p key={i}>
                <Rich text={p} />
              </p>
            ))}
          </div>
          {board.bullets && (
            <div className="mt-5 rounded-lg border-l-[3px] border-[#dbb357] bg-[#faf7ef] px-4 py-3">
              <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.16em] text-[#b8892a] uppercase">Conditions & mitigations</div>
              <ul className="space-y-1 text-[11px] leading-snug text-[#2d3550]">
                {board.bullets.map((b) => (
                  <li key={b} className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#b8892a]" />
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-6 grid grid-cols-4 gap-2">
            {(["equityIrr", "projectIrr", "npv", "moic", "totalDevelopmentCost", "peakDebt", "netProfit", "paybackMonth"] as const).map((k) => (
              <div key={k} className="rounded-md bg-[#f5f3ee] px-3 py-2">
                <div className="text-[8.5px] tracking-[0.12em] text-[#6d758f] uppercase">{METRICS[k].short ?? METRICS[k].label}</div>
                <div className="text-[14px] font-semibold tabular">{fmtMetric(m[k], METRICS[k].format)}</div>
                {!sc.isBase && <div className={cn("text-[9px] font-semibold", (m[k] - base.metrics[k] >= 0) === METRICS[k].up ? "text-[#2f7d5b]" : "text-[#b4452c]")}>{fmtDelta(m[k] - base.metrics[k], METRICS[k].format)} vs base</div>}
              </div>
            ))}
          </div>
          <p className="mt-4 text-[9px] text-[#6d758f]">Indicative view generated by the platform&apos;s simulated AI analyst from model outputs; it is not investment advice.</p>
        </>
      ),
    });
  }

  if (has("overview")) {
    body.push({
      key: "overview",
      node: (
        <>
          <H kicker="02 · Project overview">{project.name}</H>
          <p className="text-[11.5px] leading-[1.6] text-[#2d3550]">{project.description}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {project.components.map((c) => (
              <div key={c.label} className="rounded-md border border-[#e8e4da] px-3 py-2.5">
                <div className="text-[9px] tracking-[0.12em] text-[#6d758f] uppercase">{c.label}</div>
                <div className="text-[18px] font-semibold">{c.value}</div>
                <div className="text-[9.5px] leading-snug text-[#6d758f]">{c.detail}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-4 gap-3 text-[10.5px]">
            {[
              ["Land area", `${num(a.development.landArea)} sqm`],
              ["Built-up area", `${num(a.development.gfa)} sqm`],
              ["Programme", `${project.startYear}–${project.startYear + project.investmentPeriod - 1}`],
              ["Construction", `${a.development.constructionDuration} months`],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="text-[8.5px] tracking-[0.12em] text-[#6d758f] uppercase">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-5 text-[10px] font-bold tracking-[0.16em] text-[#b8892a] uppercase">Development cost build-up</div>
          <table className="mt-2 w-full text-[10.5px]">
            <tbody>
              {costs.map((c) => (
                <tr key={c.key} className="border-b border-[#efece4]">
                  <td className="py-1">{c.label}</td>
                  <td className="py-1 text-right tabular">{sar(c.value)}</td>
                  <td className="w-14 py-1 text-right text-[#6d758f] tabular">{pct(c.value / m.totalDevelopmentCost, 1)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-1.5">Total development cost</td>
                <td className="py-1.5 text-right tabular">{sar(m.totalDevelopmentCost)}</td>
                <td className="py-1.5 text-right tabular">100%</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    });
  }

  if (has("returns") || has("comparison")) {
    body.push({
      key: "comparison",
      node: (
        <>
          <H kicker="03 · Returns & scenarios">{compare.length > 1 ? `Scenario ${sc.code} against ${compare.length - 1} alternative${compare.length > 2 ? "s" : ""}` : "Key financial metrics"}</H>
          <div className="overflow-x-auto">
          <table className="w-full text-[10.5px]">
            <thead>
              <tr className="border-b-2 border-[#161c2d] text-[9px] tracking-[0.1em] text-[#6d758f] uppercase">
                <th className="py-1.5 text-left font-semibold">Metric</th>
                {compare.map((s) => (
                  <th key={s.id} className="py-1.5 text-right font-semibold">
                    <span className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: s.color }} />
                    {s.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.flatMap((g) => g.keys)
                .filter((k) => !irrelevantMetric(project, k))
                .filter((k) => (has("comparison") && compare.length <= 2) || REPORT_KEYS.includes(k))
                .map((k) => (
                  <tr key={k} className="border-b border-[#efece4]">
                    <td className="py-1">{METRICS[k].label}</td>
                    {compare.map((s, i) => {
                      const v = cmpRes[s.id].metrics[k];
                      const d = v - m[k];
                      return (
                        <td key={s.id} className="py-1 text-right tabular sm:whitespace-nowrap">
                          <span className={cn(i === 0 && "font-semibold")}>{fmtMetric(v, METRICS[k].format)}</span>
                          {i > 0 && Math.abs(d) > 1e-6 && <span className={cn("ml-1 text-[8.5px]", (d >= 0) === METRICS[k].up ? "text-[#2f7d5b]" : "text-[#b4452c]")}>{fmtDelta(d, METRICS[k].format)}</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
          </div>
          {compare.length > 1 && (
            <div className="mt-4">
              <div className="mb-2 text-[10px] font-bold tracking-[0.16em] text-[#b8892a] uppercase">Equity IRR ranking</div>
              <RankBars
                format="pct"
                reference={project.baseAssumptions.financing.hurdleRate}
                referenceLabel="12% incentive hurdle"
                items={[...compare].sort((x, y) => cmpRes[y.id].metrics.equityIrr - cmpRes[x.id].metrics.equityIrr).map((s) => ({ label: `${s.code} · ${s.name}`, value: cmpRes[s.id].metrics.equityIrr, color: s.color, highlight: s.id === sc.id }))}
              />
              <div className="mt-3 space-y-0.5 text-[9.5px] text-[#6d758f]">
                {compare.map((s) => (
                  <div key={s.id}>
                    <span className="font-semibold text-[#161c2d]">{s.code}</span> — {s.isBase ? (validated ? "Workbook base case" : "Base case (illustrative)") : leverSummary(s.levers, s.overrides)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ),
    });
  }

  if (has("cashflow")) {
    const years = r.annual;
    body.push({
      key: "cashflow",
      node: (
        <>
          <H kicker="04 · Financing & cash flow">Funded by {sar(m.equity)} equity and {sar(m.peakDebt)} peak debt</H>
          {a.financing.alGharbiahEquity + a.financing.otherInvestorEquity > 0.5 && (
            <p className="-mt-1 mb-2 text-[10.5px] font-medium text-[#2d3550]">Equity {sar(m.equity)} = {sar(m.equity - a.financing.alGharbiahEquity - a.financing.otherInvestorEquity)} land contributed in kind + {sar(a.financing.alGharbiahEquity + a.financing.otherInvestorEquity)} cash equity.</p>
          )}
          <p className="text-[11px] leading-[1.6] text-[#2d3550]">
            {m.peakDebt > 1 ? `Bank debt at ${pct(a.financing.saibor + a.financing.margin, 2)} bridges construction, with interest of ${sar(m.totalInterest)} capitalised. After completion, ${pct(a.financing.sweepPct, 0)} of surplus cash repays debt; investors reach` : "No bank debt is drawn: equity and sales collections fund the whole development. Investors reach"} payback in month {isFinite(m.paybackMonth) ? m.paybackMonth : "—"}. Investors receive {sar(m.distributions + m.incentive)} in distributions before the developer incentive; after the {sar(m.incentive)} incentive (20% of value created above the {pct(a.financing.hurdleRate, 0)} hurdle) they receive {sar(m.distributions)}.
          </p>
          <table className="mt-4 w-full text-[9.5px]">
            <thead>
              <tr className="border-b-2 border-[#161c2d] text-[8.5px] tracking-[0.08em] text-[#6d758f] uppercase">
                <th className="py-1.5 text-left font-semibold">SAR M</th>
                {years.map((y) => (
                  <th key={y.year} className="py-1.5 text-right font-semibold">
                    {y.year}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Inflows", (y) => y.inflows],
                  ["Development cost", (y) => y.outflows],
                  ["Net before financing", (y) => y.inflows + y.outflows],
                  ["Interest & fees", (y) => y.interest + y.fundManagement + y.fundStructuring + y.bankFee],
                  ["Net after interest & fees", (y) => y.netPreFinancing],
                  ["Debt drawn", (y) => y.debtRaised],
                  ["Debt repaid", (y) => y.debtRepaid],
                  ["Distributions before incentive", (y) => -y.dividends],
                  ["Less: developer incentive", (y) => y.incentive],
                  ["Distributions after incentive", (y) => -y.dividends + y.incentive],
                  ["Debt balance (YE)", (y) => y.debtBalance],
                ] as [string, (y: (typeof years)[number]) => number][]
              ).map(([label, get]) => (
                <tr key={label} className="border-b border-[#efece4]">
                  <td className="py-1">{label}</td>
                  {years.map((y) => {
                    const v = get(y) / 1e6;
                    return (
                      <td key={y.year} className="py-1 text-right tabular">
                        {Math.abs(v) < 0.05 ? "–" : v < 0 ? `(${Math.abs(v).toFixed(0)})` : v.toFixed(0)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 grid grid-cols-4 gap-2 text-[10px]">
            {[
              ["Peak debt", sar(m.peakDebt)],
              ["Loan-to-cost", pct(m.loanToCost, 1)],
              ["Interest", sar(m.totalInterest)],
              ["Developer incentive", sar(m.incentive)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-md bg-[#f5f3ee] px-3 py-2">
                <div className="text-[8.5px] tracking-[0.12em] text-[#6d758f] uppercase">{k}</div>
                <div className="text-[13px] font-semibold">{v}</div>
              </div>
            ))}
          </div>
        </>
      ),
    });
  }

  if (has("risks")) {
    body.push({
      key: "risks",
      node: (
        <>
          <H kicker="05 · Risks & mitigations">Risk register</H>
          <div className="space-y-2">
            {risks.slice(0, 6).map((x) => (
              <div key={x.id} className="flex gap-3 rounded-md border border-[#e8e4da] px-3 py-2">
                <span className={cn("mt-0.5 grid h-5 min-w-7 place-items-center rounded px-1 text-[9px] font-bold text-white", x.severity === "High" ? "bg-[#b4452c]" : x.severity === "Medium" ? "bg-[#c98a12]" : "bg-[#6f9e98]")}>{x.score}</span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold">
                    {x.title} <span className="font-normal text-[#6d758f]">· {x.category}</span>
                  </div>
                  <div className="text-[10px] leading-snug text-[#2d3550]">{x.evidence}</div>
                  <div className="text-[10px] leading-snug text-[#2f7d5b]">Mitigation: {x.mitigation}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      ),
    });
  }

  if (has("ai")) {
    body.push({
      key: "ai",
      node: (
        <>
          <H kicker="06 · AI commentary">What drives the return</H>
          <div className="space-y-2.5 text-[11px] leading-[1.6] text-[#2d3550]">
            {drivers.paragraphs.map((p, i) => (
              <p key={i}>
                <Rich text={p} />
              </p>
            ))}
          </div>
          <table className="mt-4 w-full text-[10.5px]">
            <thead>
              <tr className="border-b-2 border-[#161c2d] text-[9px] tracking-[0.1em] text-[#6d758f] uppercase">
                <th className="py-1.5 text-left font-semibold">Input (±10% shock)</th>
                <th className="py-1.5 text-right font-semibold">Adverse</th>
                <th className="py-1.5 text-right font-semibold">Favourable</th>
                <th className="py-1.5 text-right font-semibold">Range</th>
              </tr>
            </thead>
            <tbody>
              {torn.map((t) => (
                <tr key={t.key} className="border-b border-[#efece4]">
                  <td className="py-1">{t.label}</td>
                  <td className="py-1 text-right text-[#b4452c] tabular">{pct(Math.min(t.low, t.high), 2)}</td>
                  <td className="py-1 text-right text-[#2f7d5b] tabular">{pct(Math.max(t.low, t.high), 2)}</td>
                  <td className="py-1 text-right font-semibold tabular">{(t.range * 100).toFixed(2)} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
          {board.recommendations && board.recommendations.length > 0 && (
            <div className="mt-4 rounded-lg border-l-[3px] border-[#161c2d] bg-[#f5f3ee] px-4 py-3">
              <div className="mb-1.5 text-[9.5px] font-bold tracking-[0.16em] text-[#161c2d] uppercase">Recommendations & alternatives</div>
              <ul className="space-y-1 text-[10.5px] leading-snug text-[#2d3550]">
                {board.recommendations.map((b) => (
                  <li key={b} className="flex gap-2">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#161c2d]" />
                    <span>
                      <Rich text={b} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-[9px] text-[#6d758f]">Simulated AI — commentary is generated deterministically from the platform engine&apos;s outputs.</p>
        </>
      ),
    });
  }

  if (has("assumptions")) {
    body.push({
      key: "assumptions",
      node: (
        <>
          <H kicker="Appendix A">Key assumptions — Scenario {sc.code}</H>
          <div className="grid grid-cols-2 gap-x-8 text-[10px]">
            {(
              [
                ["Land value", `SAR ${num(a.development.landRate)}/sqm`, true],
                ["Residential construction", `SAR ${num(a.development.resiCost)}/sqm`, hasResi],
                ["Hotel construction", `SAR ${num(a.development.hotelCost)}/sqm`, hasHotel],
                ["Office construction", `SAR ${num(a.development.officeCost)}/sqm`, hasOffice],
                ["Contingency", pct(a.development.contingencyPct, 1), true],
                ["Development management fee", pct(a.development.dmfPct, 1), true],
                ["Off-plan price (first year)", `SAR ${num(a.residential.offPlanPrice)}/sqm`, hasResi],
                ["Units sold off-plan", pct(a.residential.offPlanShare, 0), hasResi],
                ["Completed-unit premium", pct(a.residential.postDevPremium, 2), hasResi],
                ["Hotel ADR / occupancy", `SAR ${num(a.hotel.adr)} · ${pct(a.hotel.occupancyY1, 0)}→${pct(a.hotel.occupancyY3, 0)}`, hasHotel],
                ["Office rent", `SAR ${num(a.office.rent)}/sqm/yr`, hasOffice],
                ["Borrowing rate", pct(a.financing.saibor + a.financing.margin, 2), true],
                ["Exit cap rate", pct(a.financing.exitCapRate, 2), hasHotel || hasOffice],
                ["Incentive", `${pct(a.financing.developerShare, 0)} above ${pct(a.financing.hurdleRate, 0)} hurdle`, true],
              ] as [string, string, boolean][]
            )
              .filter(([, , show]) => show)
              .map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-[#efece4] py-1">
                <span className="text-[#6d758f]">{k}</span>
                <span className="font-semibold tabular">{v}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 text-[9.5px] font-bold tracking-[0.16em] text-[#b8892a] uppercase">Changes from the base case</div>
          {scDrivers.length === 0 ? (
            <p className="mt-1 text-[10px] text-[#6d758f]">None — Scenario {sc.code} uses the {validated ? "workbook" : "illustrative"} base case assumptions.</p>
          ) : (
            <>
              <table className="mt-1.5 w-full text-[9.5px]">
                <thead>
                  <tr className="border-b-2 border-[#161c2d] text-[8.5px] tracking-[0.08em] text-[#6d758f] uppercase">
                    <th className="py-1 text-left font-semibold">Assumption</th>
                    <th className="py-1 text-right font-semibold">Original</th>
                    <th className="py-1 text-right font-semibold">Revised</th>
                    <th className="py-1 text-right font-semibold">How</th>
                  </tr>
                </thead>
                <tbody>
                  {scChanges.map((c) => (
                    <tr key={c.id} className="border-b border-[#efece4]">
                      <td className="py-0.5">{c.field.label}</td>
                      <td className="py-0.5 text-right text-[#6d758f] tabular">{fieldDisplay(c.base, c.field.format)}</td>
                      <td className="py-0.5 text-right font-semibold tabular">{fieldDisplay(c.value, c.field.format)}</td>
                      <td className="py-0.5 text-right text-[#6d758f]">{c.via === "edit" ? "Edited" : c.via === "both" ? "Edited + lever" : "Lever"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="mt-3 w-full text-[9.5px]">
                <thead>
                  <tr className="border-b-2 border-[#161c2d] text-[8.5px] tracking-[0.08em] text-[#6d758f] uppercase">
                    <th className="py-1 text-left font-semibold">Impact of each change</th>
                    <th className="py-1 text-right font-semibold">Equity IRR</th>
                    <th className="py-1 text-right font-semibold">NPV</th>
                    <th className="py-1 text-right font-semibold">Dev. cost</th>
                  </tr>
                </thead>
                <tbody>
                  {scDrivers.map((d) => (
                    <tr key={d.id} className="border-b border-[#efece4]">
                      <td className="py-0.5">{d.label}</td>
                      <td className={cn("py-0.5 text-right font-semibold tabular", d.dIrr >= 0 ? "text-[#2f7d5b]" : "text-[#b4452c]")}>{fmtDelta(d.dIrr, "pct")}</td>
                      <td className="py-0.5 text-right tabular">{fmtDelta(d.dNpv, "sarM")}</td>
                      <td className="py-0.5 text-right tabular">{Math.abs(d.dTdc) < 5e4 ? "–" : fmtDelta(d.dTdc, "sarM")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      ),
    });
  }

  if (has("provenance")) {
    body.push({
      key: "provenance",
      node: (
        <>
          <H kicker="Appendix B">Data provenance</H>
          <div className="space-y-2 text-[10.5px] leading-[1.6] text-[#2d3550]">
            {validated ? (
              <p>
                Inputs are taken from <strong>Al Corniche Project_20261218.xlsm</strong>. Results are calculated by the platform engine, which reproduces the workbook&apos;s monthly cash-flow model (85 periods: Month 0 for the land contribution plus 84 months, January 2027 – December 2033); all 26 headline outputs reconcile to the workbook (IRRs within 0.0001%).
              </p>
            ) : (
              <p>
                {project.name} uses the platform&apos;s <strong>simplified illustrative model</strong>. Figures are placeholders for demonstration and have not been validated against a workbook.
              </p>
            )}
            <p>
              Scenario {sc.code} {sc.isBase ? "is the base case." : sc.illustrativeExample ? "is an illustrative stress scenario created for demonstration." : "was created by a platform user in this session."} Narrative sections are produced by a simulated AI analyst (no external AI service).
            </p>
            <p className="text-[9.5px] text-[#6d758f]">Generated {date.toLocaleString("en-GB")} by {author}. Prototype output — not for external distribution.</p>
          </div>
        </>
      ),
    });
  }

  // pack body sections two per page (summary alone)
  const chunks: { key: string; node: ReactNode }[][] = [];
  for (const b of body) {
    const last = chunks[chunks.length - 1];
    const SOLO = ["summary", "comparison", "cashflow", "overview", "ai", "assumptions"];
    const solo = SOLO.includes(b.key);
    if (!last || solo || last.length >= 2 || SOLO.includes(last[0].key)) chunks.push([b]);
    else last.push(b);
  }
  const total = chunks.length + 1;
  chunks.forEach((c, i) =>
    pages.push(
      <Page key={c.map((x) => x.key).join("-")} n={i + 2} total={total} title={`${project.name} — ${config.title}`}>
        <div className="space-y-10">
          {c.map((x) => (
            <section key={x.key}>{x.node}</section>
          ))}
        </div>
      </Page>,
    ),
  );

  return <FitStack>{pages}</FitStack>;
}

/** A4 pages keep their true 794px width (so layout matches print); on narrower screens the stack is zoomed down to fit. */
function FitStack({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(host);
      const inner = host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setZoom(Math.min(1, inner / 794));
    });
    ro.observe(host);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="report-stack flex flex-col gap-8" style={{ zoom }}>
      {children}
    </div>
  );
}
