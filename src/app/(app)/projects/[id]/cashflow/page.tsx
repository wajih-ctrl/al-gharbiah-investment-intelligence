"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { AnnualCashflowChart, DebtCurveChart } from "@/components/charts/finance-charts";
import { Container } from "@/components/kit/container";
import { KpiStrip } from "@/components/kit/kpi";
import { PageHeader, Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { ScenarioBasis } from "@/components/project/scenario-basis";
import { useProjectPage } from "@/components/project/use-project";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pct, sar, shortDate } from "@/lib/format";
import { scenarioAssumptions } from "@/lib/results";
import { annualCashflow, type AnnualCf } from "@/lib/series";
import { cn } from "@/lib/utils";
import { componentsOf } from "@/lib/changes";

const ROWS: { key: keyof AnnualCf; label: string; strong?: boolean; group?: string; balance?: boolean }[] = [
  { key: "sales", label: "Net sales collections", group: "Inflows" },
  { key: "noi", label: "Operating NOI (hotel & office)" },
  { key: "exit", label: "Exit proceeds" },
  { key: "inflows", label: "Total inflows", strong: true },
  { key: "land", label: "Land", group: "Development cost" },
  { key: "construction", label: "Construction, parking & landscaping" },
  { key: "soft", label: "Soft costs & DMF" },
  { key: "outflows", label: "Total development cost", strong: true },
  { key: "preFinancing", label: "Net cash flow before financing", strong: true },
  { key: "interest", label: "Interest", group: "Financing costs" },
  { key: "fees", label: "Bank & fund fees" },
  { key: "netPre", label: "Net cash flow after interest & fees", strong: true },
  { key: "equity", label: "Equity contributed", group: "Funding & distributions" },
  { key: "debtDrawn", label: "Debt drawn" },
  { key: "debtRepaid", label: "Debt repaid" },
  { key: "distPre", label: "Distributions before developer incentive", group: "Investor distributions" },
  { key: "distIncentive", label: "Less: developer incentive (20% above 12% hurdle)" },
  { key: "distPost", label: "Distributions after developer incentive", strong: true },
  { key: "debt", label: "Debt balance (year end)", balance: true, group: "Balances" },
  { key: "cash", label: "Cash balance (year end)", balance: true },
  { key: "cumInvestor", label: "Cumulative investor cash flow", balance: true },
];

export default function CashflowPage() {
  const { project, active, result, baseRes } = useProjectPage();
  if (!project || !active || !result || !baseRes) return null;
  const a = scenarioAssumptions(project, active);
  const f = a.financing;
  const m = result.metrics;
  const annual = annualCashflow(result);
  const peakIdx = result.monthly.debtBalance.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const landowner = Math.max(0, m.equity - f.alGharbiahEquity - f.otherInvestorEquity);
  const isCorniche = project.engine === "corniche";
  const totalUses = m.totalDevelopmentCost + m.totalInterest + m.bankFee + m.fundFees;
  const internal = Math.max(0, totalUses - m.equity - m.peakDebt);

  // Hide lines that are zero throughout (e.g. hotel NOI for a villa-only project); keep group headings
  const comps = componentsOf(project);
  const noiLabel = comps.hasHotel && comps.hasOffice ? "Operating NOI (hotel & office)" : comps.hasHotel ? "Operating NOI (hotel)" : "Operating NOI (office)";
  const rows: typeof ROWS = [];
  let pendingGroup: string | undefined;
  for (const r of ROWS) {
    if (r.group) pendingGroup = r.group;
    if (!r.strong && annual.every((x) => Math.abs(x[r.key]) < 1)) continue;
    rows.push({ ...r, label: r.key === "noi" ? noiLabel : r.label, group: pendingGroup });
    pendingGroup = undefined;
  }

  const exportCsv = () => {
    const header = ["Line", ...annual.map((x) => x.year), "Total"];
    const lines = rows.map((r) => [r.label, ...annual.map((x) => (x[r.key] / 1e6).toFixed(3)), r.balance ? "" : (annual.reduce((s, x) => s + x[r.key], 0) / 1e6).toFixed(3)]);
    const csv = [header, ...lines].map((l) => l.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = `${project.id}-scenario-${active.code}-annual-cashflow.csv`;
    el.click();
    URL.revokeObjectURL(url);
    toast.success("Annual cash flow exported (SAR M)");
  };

  return (
    <Container className="space-y-6">
      <ScenarioBasis />
      <PageHeader
        eyebrow={<>Financing & cash flow · Scenario {active.code}</>}
        title="Financing and cash flow"
        description="How the project is funded month by month: equity first, bank debt to bridge construction, sales and operations repaying debt through the cash sweep."
        actions={
          <Button variant="outline" onClick={exportCsv}>
            <Download /> Export CSV
          </Button>
        }
      />
      <div className="space-y-2">
        <div className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Investment returns</div>
        <KpiStrip metrics={m} keys={["equityIrr", "projectIrr", "npv", "roi", "moic", "paybackMonth"]} base={active.isBase ? undefined : baseRes.metrics} />
      </div>
      <div className="space-y-2">
        <div className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Funding</div>
        <KpiStrip metrics={m} keys={["equity", "peakDebt", "loanToCost", "totalInterest", "distributions", "netProfit"]} base={active.isBase ? undefined : baseRes.metrics} />
      </div>

      <Panel title="Cash flow profile" badge={<Provenance kind="calculated" />} bodyClassName="pt-3">
        <Tabs defaultValue="annual">
          <TabsList className="h-auto max-w-full flex-wrap">
            <TabsTrigger value="annual">Annual project cash flow</TabsTrigger>
            <TabsTrigger value="debt">Debt & investor position (monthly)</TabsTrigger>
          </TabsList>
          <TabsContent value="annual" className="pt-4">
            <AnnualCashflowChart r={result} />
          </TabsContent>
          <TabsContent value="debt" className="pt-4">
            <DebtCurveChart r={result} />
            <p className="mt-2 text-[12px] text-muted-foreground">
              {m.peakDebt > 1 ? (
                <>
                  Debt peaks at <span className="font-semibold text-navy-900">{sar(m.peakDebt)}</span> in {shortDate(result.dates[peakIdx])};
                </>
              ) : (
                <>No bank debt is drawn: equity and sales collections fund the development;</>
              )}{" "}
              investor cash flow turns positive in month {isFinite(m.paybackMonth) ? m.paybackMonth : "—"}.
            </p>
          </TabsContent>
        </Tabs>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Sources & uses" description="Whole-life funding" badge={<Provenance kind="calculated" />}>
          <div className="space-y-4 text-[12.5px]">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Sources</div>
              {[
                ...(isCorniche
                  ? [
                      ["Landowner — land in kind", landowner],
                      ["Al Gharbiah — cash equity", f.alGharbiahEquity],
                      ["Other investor — cash equity", f.otherInvestorEquity],
                    ]
                  : [
                      ["Land contributed in kind", landowner],
                      ["Cash equity", f.alGharbiahEquity + f.otherInvestorEquity],
                    ]),
                ["Senior bank debt (peak)", m.peakDebt],
                ["Sales & operating cash reinvested", internal],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between border-b border-border/50 py-1.5">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="font-semibold tabular">{sar(v as number)}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Uses</div>
              {[
                ["Development cost", m.totalDevelopmentCost],
                ["Capitalised interest", m.totalInterest],
                ["Bank fee", m.bankFee],
                ["Fund fees", m.fundFees],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between border-b border-border/50 py-1.5">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="font-semibold tabular">{sar(v as number)}</span>
                </div>
              ))}
              <div className="flex justify-between py-2 font-semibold">
                <span>Total uses</span>
                <span className="tabular">{sar(totalUses)}</span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Debt terms" description="Construction facility" badge={<Provenance kind={isCorniche ? "workbook" : "illustrative"} />}>
          <div className="space-y-2 text-[12.5px]">
            {[
              ["Base rate (SAIBOR)", pct(f.saibor, 2)],
              ["Margin", pct(f.margin, 2)],
              ["All-in rate", pct(f.saibor + f.margin, 2)],
              ["Arrangement fee", `${pct(f.bankFeePct, 1)} of facility`],
              ["Cash sweep to debt", pct(f.sweepPct, 0)],
              ["Peak balance", m.peakDebt > 1 ? `${sar(m.peakDebt)} · ${shortDate(result.dates[peakIdx])}` : "No debt drawn"],
              ["Loan-to-cost", pct(m.loanToCost, 1)],
              ["Total interest", sar(m.totalInterest)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-border/50 py-1.5">
                <span className="text-muted-foreground">{k}</span>
                <span className="font-semibold tabular">{v}</span>
              </div>
            ))}
            <p className="pt-2 text-[11.5px] leading-relaxed text-muted-foreground">
              {m.peakDebt > 1
                ? `Interest is capitalised during construction; after completion ${pct(f.sweepPct, 0)} of surplus cash repays debt and ${pct(1 - f.sweepPct, 0)} is distributed. The final month repays any balance.`
                : "In this scenario the facility is not drawn: equity and sales collections cover every month's costs, so no interest is paid and surplus cash is distributed."}
            </p>
          </div>
        </Panel>

        <Panel title="Investor returns" description="From gross to net" badge={<Provenance kind="calculated" />}>
          <div className="space-y-3">
            {[
              { k: "Project IRR (unlevered)", v: m.projectIrr },
              { k: "Equity IRR before fees", v: m.equityIrrPreFees },
              { k: "Equity IRR before incentive", v: m.equityIrrPreIncentive },
              { k: "Equity IRR (net)", v: m.equityIrr, strong: true },
            ].map((x) => (
              <div key={x.k}>
                <div className="flex justify-between text-[12.5px]">
                  <span className={cn(x.strong ? "font-semibold text-navy-900" : "text-muted-foreground")}>{x.k}</span>
                  <span className="font-semibold tabular">{pct(x.v, 2)}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", x.strong ? "bg-gold" : "bg-navy-800/70")} style={{ width: `${Math.max(2, (x.v / 0.25) * 100)}%` }} />
                </div>
              </div>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-3 border-t pt-3 text-[12px]">
              <div>
                <div className="text-muted-foreground">Equity in</div>
                <div className="font-semibold tabular">{sar(m.equity)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Distributions before incentive</div>
                <div className="font-semibold tabular">{sar(m.distributions + m.incentive)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Less: developer incentive</div>
                <div className="font-semibold tabular">{m.incentive > 0.5 ? `−${sar(m.incentive)}` : sar(0)}</div>
              </div>
              <div>
                <div className="font-semibold text-navy-900">Distributions after incentive</div>
                <div className="font-semibold tabular">{sar(m.distributions)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">NPV @ {pct(f.discountRate, 0)}</div>
                <div className="font-semibold tabular">{sar(m.npv)}</div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Annual cash flow statement" description="SAR millions · calendar years · balances at year end" badge={<Provenance kind="calculated" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-[12px]">
            <thead>
              <tr className="border-b bg-muted/40 text-[10.5px] tracking-wide text-muted-foreground uppercase">
                <th className="sticky left-0 bg-muted/40 px-5 py-2.5 text-left font-medium">SAR M</th>
                {annual.map((x) => (
                  <th key={x.year} className="px-3 py-2.5 text-right font-medium">
                    {x.year}
                  </th>
                ))}
                <th className="px-5 py-2.5 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const total = annual.reduce((s, x) => s + x[r.key], 0);
                return [
                  r.group ? (
                    <tr key={`${r.key}-g`}>
                      <td colSpan={annual.length + 2} className="px-5 pt-3 pb-1 text-[10.5px] font-semibold tracking-[0.12em] text-gold-deep uppercase">
                        {r.group}
                      </td>
                    </tr>
                  ) : null,
                  <tr key={r.key} className={cn("border-b border-border/50", r.strong && "bg-muted/30 font-semibold")}>
                    <td className="sticky left-0 bg-card px-5 py-1.5 text-navy-900">{r.label}</td>
                    {annual.map((x) => {
                      const v = x[r.key] / 1e6;
                      return (
                        <td key={x.year} className={cn("px-3 py-1.5 text-right tabular", v < -0.05 && "text-negative/90", Math.abs(v) < 0.05 && "text-muted-foreground/50")}>
                          {Math.abs(v) < 0.05 ? "–" : v < 0 ? `(${Math.abs(v).toFixed(1)})` : v.toFixed(1)}
                        </td>
                      );
                    })}
                    <td className="px-5 py-1.5 text-right font-semibold tabular">{r.balance ? "" : Math.abs(total / 1e6) < 0.05 ? "–" : total < 0 ? `(${Math.abs(total / 1e6).toFixed(1)})` : (total / 1e6).toFixed(1)}</td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </Container>
  );
}
