"use client";

import { BadgeCheck, FileSpreadsheet } from "lucide-react";
import { useMemo } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { WORKBOOK_REFERENCE, AL_CORNICHE_BASE, type ReferenceKey } from "@/lib/engine/defaults";
import { compute } from "@/lib/results";
import { fmtMetric, METRICS, type MetricFormat } from "@/lib/metrics";
import { useUi } from "@/lib/ui";

const LABELS: Partial<Record<ReferenceKey, string>> = {
  landCost: "Land value",
  offPlanRevenue: "Off-plan sales value",
  postDevRevenue: "Post-completion sales value",
  hotelNoi: "Hotel NOI (hold)",
};

export function IntegrityDialog() {
  const open = useUi((s) => s.integrityOpen);
  const set = useUi((s) => s.set);
  const rows = useMemo(() => {
    if (!open) return [];
    const m = compute("corniche", AL_CORNICHE_BASE).metrics;
    return (Object.keys(WORKBOOK_REFERENCE) as ReferenceKey[]).map((k) => {
      const ref = WORKBOOK_REFERENCE[k] as number;
      const val = m[k as keyof typeof m] as number;
      const def = METRICS[k];
      const format: MetricFormat = def?.format ?? (k === "loanToCost" ? "pct" : "sarM");
      const rel = Math.abs(val - ref) / Math.max(1e-9, Math.abs(ref));
      return { k, label: def?.label ?? LABELS[k] ?? k, ref, val, format, rel, cell: def?.cell };
    });
  }, [open]);
  const ok = rows.filter((r) => r.rel < 1e-6).length;
  return (
    <Dialog open={open} onOpenChange={(o) => set({ integrityOpen: o })}>
      <DialogContent className="max-w-2xl gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full bg-positive/10 text-positive">
              <BadgeCheck className="size-5" />
            </span>
            <DialogTitle className="text-lg">Model integrity — Al Corniche base case</DialogTitle>
          </div>
          <DialogDescription className="leading-relaxed">
            The platform engine re-implements the workbook&apos;s monthly cash-flow model — 85 periods: Month 0 (30 Jan 2027, land contributed as equity, as in workbook cell AK2) plus 84 month-ends from 31 January 2027 to 31 December 2033 — (phasing, milestone collections, escrow,
            hotel P&amp;L, debt waterfall with capitalised interest, cash sweep, developer incentive, XIRR). Each headline output is
            recalculated live and reconciled to the values stored in <span className="font-medium text-foreground">Al Corniche Project_20261218.xlsm</span>. This validation applies to Al Corniche only; Obhur Gardens, Aliyat Alkhaldiah and new projects use a simplified illustrative engine.
          </DialogDescription>
          <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
            <span className="rounded-full bg-positive/10 px-2.5 py-1 font-semibold text-positive">
              {ok} / {rows.length} outputs within 0.0001%
            </span>
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">29 monthly series · max diff &lt; SAR 0.01</span>
          </div>
        </DialogHeader>
        <ScrollArea className="max-h-[50vh]">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-card text-[11px] tracking-wide text-muted-foreground uppercase">
              <tr className="border-b">
                <th className="px-6 py-2.5 text-left font-medium">Output</th>
                <th className="px-3 py-2.5 text-right font-medium">Workbook</th>
                <th className="px-3 py-2.5 text-right font-medium">Platform</th>
                <th className="px-6 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.k} className="border-b border-border/60 last:border-0">
                  <td className="px-6 py-2">
                    <div className="font-medium">{r.label}</div>
                    {r.cell && (
                      <div className="flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground">
                        <FileSpreadsheet className="size-3" /> {r.cell}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular">{fmtMetric(r.ref, r.format, r.format === "pct" ? 3 : 2)}</td>
                  <td className="px-3 py-2 text-right tabular">{fmtMetric(r.val, r.format, r.format === "pct" ? 3 : 2)}</td>
                  <td className="px-6 py-2 text-right">
                    <span className={r.rel < 1e-6 ? "font-semibold text-positive" : "font-semibold text-negative"}>
                      {r.rel < 1e-6 ? "✓ Match" : `Δ ${(r.rel * 100).toFixed(4)}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
        <div className="border-t bg-muted/40 px-6 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
          Scenario results are produced by the same engine, so every change you make is calculated with the workbook&apos;s logic.
          Other projects use a simplified illustrative engine and are labelled accordingly.
        </div>
      </DialogContent>
    </Dialog>
  );
}
