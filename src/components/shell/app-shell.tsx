"use client";

import { BadgeCheck, ChevronRight, FlaskConical, Lock, Menu, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { ArchMark, Logo } from "@/components/kit/brand";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useRole } from "@/lib/results";
import { useApp } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { CreateScenarioDialog } from "./create-scenario-dialog";
import { IntegrityDialog } from "./integrity-dialog";
import { adminNav, isActive, projectTabs, workspaceNav, type NavItem } from "./nav";
import { RoleMenu } from "./role-menu";

function BootScreen() {
  return (
    <div className="grid min-h-svh place-items-center bg-navy-900">
      <div className="flex flex-col items-center gap-4">
        <ArchMark className="size-12 animate-pulse" />
        <div className="text-[12px] tracking-[0.2em] text-white/50 uppercase">Loading session</div>
      </div>
    </div>
  );
}

function NavLink({ item, pathname, locked, onClick }: { item: NavItem; pathname: string; locked?: boolean; onClick?: () => void }) {
  const active = isActive(pathname, item);
  const Icon = item.icon;
  const inner = (
    <Link
      href={locked ? "#" : item.href}
      onClick={(e) => {
        if (locked) {
          e.preventDefault();
          toast("Admin settings are available to the Administrator role", {
            description: "Switch role from the profile menu to explore admin features.",
          });
          return;
        }
        onClick?.();
      }}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors",
        active ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white",
        locked && "opacity-50",
      )}
    >
      {active && <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-gold" />}
      <Icon className={cn("size-[17px] shrink-0", active ? "text-gold" : "text-white/45 group-hover:text-white/80")} />
      <span className="truncate">{item.label}</span>
      {locked && <Lock className="ml-auto size-3.5" />}
    </Link>
  );
  return inner;
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const role = useRole();
  const lastProjectId = useUi((s) => s.lastProjectId);
  const project = useApp((s) => s.projects.find((p) => p.id === lastProjectId) ?? s.projects[0]);
  const setUi = useUi((s) => s.set);
  const inIllustrative = !!project && project.engine !== "corniche" && pathname.startsWith(`/projects/${project.id}`);
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-navy-900 text-white">
      <div className="pointer-events-none absolute inset-0 arch-grid opacity-[0.35]" />
      <div className="relative flex h-16 shrink-0 items-center px-5">
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3">
          <Logo tone="light" className="h-8" />
        </Link>
      </div>
      <div className="relative px-5 pb-3">
        <div className="text-[10.5px] font-semibold tracking-[0.18em] text-gold/80 uppercase">Investment Intelligence</div>
      </div>
      <nav className="relative flex-1 space-y-6 overflow-y-auto px-3 pb-4 scrollbar-thin">
        <div className="space-y-0.5">
          {workspaceNav.map((i) => (
            <NavLink key={i.href} item={i} pathname={pathname} onClick={onNavigate} />
          ))}
        </div>
        {project && (
          <div className="space-y-1">
            <Link
              href={`/projects/${project.id}`}
              onClick={onNavigate}
              className="mx-1 mb-2 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2 hover:border-gold/40"
            >
              <img src={project.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold">{project.name}</span>
                <span className="block truncate text-[11px] text-white/50">{project.location}</span>
              </span>
            </Link>
            <div className="space-y-0.5">
              {projectTabs(project.id).map((i) => (
                <NavLink key={i.href} item={i} pathname={pathname} onClick={onNavigate} />
              ))}
            </div>
          </div>
        )}
        <div className="space-y-0.5">
          <div className="px-3 pb-1 text-[10.5px] font-semibold tracking-[0.16em] text-white/35 uppercase">Administration</div>
          <NavLink item={adminNav} pathname={pathname} locked={!role.canAdmin} onClick={onNavigate} />
        </div>
      </nav>
      <div className="relative space-y-3 border-t border-white/10 p-4">
        {inIllustrative ? (
          <button
            onClick={() => setUi({ integrityOpen: true })}
            className="flex w-full items-center gap-3 rounded-xl bg-gold/10 px-3 py-2.5 text-left ring-1 ring-gold/30 transition hover:bg-gold/15"
          >
            <FlaskConical className="size-5 shrink-0 text-gold" />
            <span className="min-w-0 leading-tight">
              <span className="block text-[12.5px] font-semibold text-white">Illustrative model</span>
              <span className="block text-[11px] text-white/55">{project?.name} is not workbook-validated</span>
            </span>
          </button>
        ) : (
          <button
            onClick={() => setUi({ integrityOpen: true })}
            className="flex w-full items-center gap-3 rounded-xl bg-positive/15 px-3 py-2.5 text-left ring-1 ring-positive/30 transition hover:bg-positive/20"
          >
            <BadgeCheck className="size-5 shrink-0 text-[#7fd1aa]" />
            <span className="min-w-0 leading-tight">
              <span className="block text-[12.5px] font-semibold text-white">Al Corniche model validated</span>
              <span className="block text-[11px] text-white/55">26 / 26 outputs match the workbook</span>
            </span>
          </button>
        )}
        <div className="text-[10.5px] leading-relaxed text-white/35">
          Prototype · frontend only · session data stays in this browser tab.
        </div>
      </div>
    </div>
  );
}

function Crumbs() {
  const pathname = usePathname();
  const projects = useApp((s) => s.projects);
  const parts = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; href: string }[] = [];
  if (parts[0] === "dashboard") crumbs.push({ label: "Dashboard", href: "/dashboard" });
  if (parts[0] === "admin") crumbs.push({ label: "Admin settings", href: "/admin" });
  if (parts[0] === "projects") {
    crumbs.push({ label: "Projects", href: "/projects" });
    if (parts[1] === "new") crumbs.push({ label: "New project", href: "/projects/new" });
    else if (parts[1]) {
      const p = projects.find((x) => x.id === parts[1]);
      crumbs.push({ label: p?.name ?? parts[1], href: `/projects/${parts[1]}` });
      if (parts[2]) {
        const tab = projectTabs(parts[1]).find((t) => t.key === parts[2]);
        crumbs.push({ label: tab?.label ?? parts[2], href: pathname });
      }
    }
  }
  return (
    <nav className="flex min-w-0 items-center gap-1.5 text-[13px]">
      {crumbs.map((c, i) => (
        <span key={c.href + i} className="flex min-w-0 items-center gap-1.5">
          {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" />}
          {i === crumbs.length - 1 ? (
            <span className="truncate font-semibold text-navy-900">{c.label}</span>
          ) : (
            <Link href={c.href} className="truncate text-muted-foreground hover:text-navy-900">
              {c.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}

function Topbar() {
  const setUi = useUi((s) => s.set);
  const lastProjectId = useUi((s) => s.lastProjectId);
  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md md:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setUi({ mobileNav: true })} aria-label="Open navigation">
        <Menu className="size-5" />
      </Button>
      <Crumbs />
      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => setUi({ commandOpen: true })}
          className="hidden h-9 w-64 items-center gap-2 rounded-lg border bg-card px-3 text-[13px] text-muted-foreground transition hover:border-gold/60 md:flex"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Search or ask…</span>
          <Kbd>Ctrl K</Kbd>
        </button>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setUi({ commandOpen: true })} aria-label="Search">
          <Search className="size-5" />
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild size="sm" className="h-9 gap-1.5 bg-navy-800 px-3 text-white hover:bg-navy-700">
              <Link href={`/projects/${lastProjectId}/insights`}>
                <Sparkles className="size-4 text-gold" />
                <span className="hidden sm:inline">Ask AI</span>
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Open the AI financial analyst (simulated)</TooltipContent>
        </Tooltip>
        <div className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <RoleMenu />
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useApp((s) => s.hydrated);
  const role = useApp((s) => s.role);
  const setRole = useApp((s) => s.setRole);
  const mobileNav = useUi((s) => s.mobileNav);
  const setUi = useUi((s) => s.set);
  const pathname = usePathname();

  useEffect(() => {
    if (hydrated && !role) {
      setRole("director");
      toast("Viewing as Investment Director", { description: "Switch role at any time from the profile menu." });
    }
  }, [hydrated, role, setRole]);

  useEffect(() => {
    const m = pathname.match(/^\/projects\/([^/]+)/);
    if (m && m[1] !== "new") setUi({ lastProjectId: m[1] });
  }, [pathname, setUi]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setUi({ commandOpen: !useUi.getState().commandOpen });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setUi]);

  if (!hydrated) return <BootScreen />;

  return (
    <div className="min-h-svh">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">
        <SidebarContent />
      </aside>
      <Sheet open={mobileNav} onOpenChange={(o) => setUi({ mobileNav: o })}>
        <SheetContent side="left" className="w-[280px] border-0 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent onNavigate={() => setUi({ mobileNav: false })} />
        </SheetContent>
      </Sheet>
      <div className="flex min-h-svh min-w-0 flex-col lg:pl-[264px] print:pl-0">
        <Topbar />
        <main className="print-root min-w-0 flex-1">{children}</main>
      </div>
      <CommandPalette />
      <IntegrityDialog />
      <CreateScenarioDialog />
    </div>
  );
}
