"use client";

import { Check, LogOut, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLES } from "@/lib/roles";
import { useRole } from "@/lib/results";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export function RoleAvatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-soft to-gold text-[11px] font-bold text-navy-900 ring-2 ring-white/70", className)}>
      {initials}
    </span>
  );
}

export function RoleMenu({ compact }: { compact?: boolean }) {
  const role = useRole();
  const setRole = useApp((s) => s.setRole);
  const resetDemo = useApp((s) => s.resetDemo);
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-1 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-gold md:pr-3">
        <RoleAvatar initials={role.initials} />
        {!compact && (
          <span className="hidden min-w-0 leading-tight md:block">
            <span className="block truncate text-[13px] font-semibold text-navy-900">{role.person}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{role.title}</span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-[11px] tracking-wide text-muted-foreground uppercase">Switch role (demo)</DropdownMenuLabel>
        {ROLES.map((r) => (
          <DropdownMenuItem
            key={r.id}
            onSelect={() => {
              setRole(r.id);
              toast.success(`Now viewing as ${r.title}`, { description: r.focus });
              router.push(r.home);
            }}
            className="gap-3 py-2"
          >
            <RoleAvatar initials={r.initials} className="size-7 ring-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium">{r.title}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{r.focus}</span>
            </span>
            {r.id === role.id && <Check className="size-4 text-gold-deep" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            resetDemo();
            toast.success("Demo data reset", { description: "Projects, scenarios and reports restored to the seeded state." });
          }}
        >
          <RotateCcw className="size-4" /> Reset demo data
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setRole(null);
            router.push("/");
          }}
        >
          <LogOut className="size-4" /> Back to role selection
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
