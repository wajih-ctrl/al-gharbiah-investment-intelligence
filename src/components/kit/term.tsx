"use client";

import { Fragment, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Plain-language definitions for the financial abbreviations used in the platform. */
export const GLOSSARY: Record<string, { name: string; def: string }> = {
  IRR: { name: "Internal rate of return", def: "The annual return at which the present value of all cash paid in equals the cash received. Equity IRR is the investors' return after debt, fees and the developer incentive; project IRR is before financing." },
  NPV: { name: "Net present value", def: "Today's value of all investor cash flows, discounted at 10% a year. Positive NPV means the project beats a 10% required return." },
  MoIC: { name: "Multiple on invested capital", def: "Total cash returned to investors ÷ equity invested. 2.5x means every SAR 1 invested returns SAR 2.50." },
  LTC: { name: "Loan-to-cost", def: "Peak bank debt ÷ total project uses (development cost plus financing costs)." },
  ROI: { name: "Return on investment", def: "Net profit to investors ÷ equity invested, over the whole investment period (not annualised)." },
  ROE: { name: "Return on equity", def: "Compound annual return on the equity invested." },
  NOI: { name: "Net operating income", def: "Operating revenue less operating costs, before financing and tax." },
  ADR: { name: "Average daily rate", def: "Average room revenue per occupied hotel room per night." },
  RevPAR: { name: "Revenue per available room", def: "Room revenue ÷ available room-nights (ADR × occupancy)." },
  SAIBOR: { name: "Saudi Arabian Interbank Offered Rate", def: "The benchmark floating interest rate; the bank margin is added on top." },
  DMF: { name: "Development management fee", def: "Fee paid to the developer for managing delivery, as a % of hard cost." },
  GFA: { name: "Gross floor area", def: "Total built-up area of all floors (also called BUA)." },
  BUA: { name: "Built-up area", def: "Total constructed floor area (gross floor area)." },
  NLA: { name: "Net leasable area", def: "Office floor area that can be let to tenants." },
  FAR: { name: "Floor area ratio", def: "Built-up area ÷ land area." },
  bps: { name: "Basis points", def: "Hundredths of a percentage point: 100 bps = 1%." },
};

const PATTERN = new RegExp(`\\b(${Object.keys(GLOSSARY).sort((a, b) => b.length - a.length).join("|")})\\b`, "g");

/** One abbreviation with a dotted underline and a definition tooltip. */
export function Term({ k, children, className }: { k: keyof typeof GLOSSARY | string; children?: ReactNode; className?: string }) {
  const g = GLOSSARY[k];
  if (!g) return <>{children ?? k}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className={cn("cursor-help underline decoration-current/40 decoration-dotted underline-offset-[3px]", className)}>
          {children ?? k}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-xs leading-relaxed normal-case">
        <div className="font-semibold">
          {k} — {g.name}
        </div>
        <div className="opacity-85">{g.def}</div>
      </TooltipContent>
    </Tooltip>
  );
}

/** Renders a label, adding glossary tooltips to any abbreviations it contains (e.g. "Equity IRR", "NPV @ 10%"). */
export function Glossed({ text, className }: { text: string; className?: string }) {
  const parts = text.split(PATTERN);
  if (parts.length === 1) return <span className={className}>{text}</span>;
  return (
    <span className={className}>
      {parts.map((p, i) => (i % 2 === 1 ? <Term key={i} k={p} /> : <Fragment key={i}>{p}</Fragment>))}
    </span>
  );
}
