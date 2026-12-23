"use client";

import { ArrowRight, BadgeCheck, Calculator, Hammer, Presentation, Settings2, Sparkles, Target, Waypoints } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/kit/brand";
import { BRAND_IMAGES } from "@/lib/data/projects";
import { ROLES, type RoleId } from "@/lib/roles";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const ICONS: Record<RoleId, typeof Target> = {
  director: Target,
  analyst: Calculator,
  devmanager: Hammer,
  board: Presentation,
  admin: Settings2,
};

const ease = [0.22, 1, 0.36, 1] as const;

export default function RoleSelection() {
  const router = useRouter();
  const setRole = useApp((s) => s.setRole);
  const choose = (id: RoleId, home: string) => {
    setRole(id);
    router.push(home);
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.08fr_1fr]">
      {/* Brand hero */}
      <section className="relative isolate flex min-h-[520px] flex-col overflow-hidden bg-navy-900 px-8 py-8 text-white md:px-14 md:py-10">
        <motion.img
          src={BRAND_IMAGES.hero}
          alt=""
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.6, ease }}
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy-950/80 via-navy-900/70 to-navy-950/95" />
        <div className="absolute inset-0 -z-10 arch-grid opacity-25" />

        <div className="flex items-center justify-between">
          <Logo tone="light" className="h-10" />
          <span className="hidden rounded-full border border-white/20 bg-white/5 px-3 py-1 text-[11px] tracking-[0.16em] text-white/70 uppercase backdrop-blur md:inline">
            Clickable prototype
          </span>
        </div>

        <div className="my-auto max-w-xl py-14">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.7, ease }} className="mb-5 flex items-center gap-2 text-[12px] font-semibold tracking-[0.22em] text-gold uppercase">
            <Sparkles className="size-4" /> AI Investment Intelligence Platform
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, ease }}
            className="text-[40px] leading-[1.05] font-semibold tracking-tight md:text-[56px]"
          >
            Every investment decision, <span className="text-gold-gradient">modelled</span> before it&apos;s made.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.8, ease }} className="mt-5 max-w-lg text-[16px] leading-relaxed text-white/70">
            Feasibility, scenarios and board-ready investment summaries for Al Gharbiah&apos;s portfolio — powered by a financial engine reconciled to the Al Corniche workbook.
          </motion.p>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7, duration: 0.8 }} className="mt-9 grid max-w-lg grid-cols-3 gap-3">
            {[
              { k: "16.84%", v: "Equity IRR · base case" },
              { k: "26 / 26", v: "Outputs match workbook" },
              { k: "85", v: "Months modelled live" },
            ].map((s) => (
              <div key={s.v} className="rounded-xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-sm">
                <div className="text-[22px] font-semibold text-gold-gradient tabular">{s.k}</div>
                <div className="mt-0.5 text-[11px] leading-tight text-white/55">{s.v}</div>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 text-[11.5px] text-white/45">
          <div className="flex items-center gap-2">
            <BadgeCheck className="size-4 text-[#7fd1aa]" /> Al Corniche Project_20261218.xlsm · validated engine
          </div>
          <div className="tracking-[0.2em] uppercase">Visionary Living Reimagined</div>
        </div>
      </section>

      {/* Role picker */}
      <section className="flex flex-col justify-center bg-ivory px-6 py-10 md:px-12 lg:px-14">
        <div className="mx-auto w-full max-w-xl">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
            <div className="text-[12px] font-semibold tracking-[0.18em] text-gold-deep uppercase">Welcome</div>
            <h2 className="mt-1.5 text-[28px] font-semibold tracking-tight text-navy-900">Choose your role</h2>
            <p className="mt-1.5 text-[14px] text-muted-foreground">Each role sees the platform through its own lens. You can switch at any time — no sign-in required.</p>
          </motion.div>

          <div className="mt-7 space-y-3">
            {ROLES.map((r, i) => {
              const Icon = ICONS[r.id];
              const recommended = r.id === "director";
              return (
                <motion.button
                  key={r.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.07, duration: 0.55, ease }}
                  onClick={() => choose(r.id, r.home)}
                  className={cn(
                    "group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border bg-card p-4 text-left shadow-[0_1px_0_rgba(22,28,45,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-gold hover:shadow-[0_18px_40px_-24px_rgba(22,28,45,0.45)] focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none",
                    recommended && "border-gold/60",
                  )}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-navy-900 text-gold transition-colors group-hover:bg-navy-800">
                    <Icon className="size-[22px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="text-[15.5px] font-semibold text-navy-900">{r.title}</span>
                      <span className="font-arabic text-[13px] text-muted-foreground" dir="rtl" lang="ar">
                        {r.titleAr}
                      </span>
                      {recommended && (
                        <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-deep uppercase">Recommended for the demo</span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">{r.focus}</span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {r.bullets.map((b) => (
                        <span key={b} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-navy-900/70">
                          {b}
                        </span>
                      ))}
                    </span>
                  </span>
                  <ArrowRight className="size-5 shrink-0 text-navy-900/30 transition-all group-hover:translate-x-0.5 group-hover:text-gold-deep" />
                </motion.button>
              );
            })}
          </div>

          <div className="mt-7 flex items-start gap-3 rounded-xl border border-dashed bg-card/60 p-3.5 text-[12px] leading-relaxed text-muted-foreground">
            <Waypoints className="mt-0.5 size-4 shrink-0 text-gold-deep" />
            <span>
              Suggested walkthrough: <span className="font-medium text-navy-900">Open Al Corniche → Adjust assumptions → View impact → Compare scenarios → Ask the AI analyst → Generate the investment summary.</span>{" "}
              Data is held in this browser session only.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
