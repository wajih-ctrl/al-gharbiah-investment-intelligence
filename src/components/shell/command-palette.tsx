"use client";

import { BadgeCheck, CirclePlus, FileText, FolderKanban, Sparkles, UserCog, Waypoints } from "lucide-react";
import { useRouter } from "next/navigation";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { suggestedFor } from "@/lib/insights";
import { ROLES } from "@/lib/roles";
import { useApp } from "@/lib/store";
import { useUi } from "@/lib/ui";
import { adminNav, projectTabs, workspaceNav } from "./nav";

export function CommandPalette() {
  const open = useUi((s) => s.commandOpen);
  const set = useUi((s) => s.set);
  const lastProjectId = useUi((s) => s.lastProjectId);
  const projects = useApp((s) => s.projects);
  const scenarios = useApp((s) => s.scenarios);
  const setRole = useApp((s) => s.setRole);
  const setActive = useApp((s) => s.setActive);
  const router = useRouter();
  const project = projects.find((p) => p.id === lastProjectId) ?? projects[0];
  const go = (href: string) => {
    set({ commandOpen: false });
    router.push(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={(o) => set({ commandOpen: o })} title="Search" description="Search pages, projects, scenarios or ask the AI analyst">
      <Command>
        <CommandInput placeholder="Search pages, scenarios, or ask a question…" />
        <CommandList className="max-h-[60vh]">
          <CommandEmpty>No results. Try “IRR drivers” or “scenario B”.</CommandEmpty>
          <CommandGroup heading="Ask the AI analyst">
            {project && suggestedFor(project).slice(0, 6).map((s) => (
              <CommandItem key={s.label} value={`ask ${s.label}`} onSelect={() => go(`/projects/${project.id}/insights?ask=${s.intent}${s.params?.pct !== undefined ? `&pct=${s.params.pct}` : ""}`)}>
                <Sparkles className="text-gold-deep" />
                {s.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Actions">
            <CommandItem
              value="create scenario new"
              onSelect={() => {
                set({ commandOpen: false, createScenario: { projectId: project.id } });
              }}
            >
              <Waypoints /> Create scenario · {project.name}
            </CommandItem>
            <CommandItem value="new project create" onSelect={() => go("/projects/new")}>
              <CirclePlus /> Create new project
            </CommandItem>
            <CommandItem value="generate investment report summary" onSelect={() => go(`/projects/${project.id}/reports`)}>
              <FileText /> Generate investment summary
            </CommandItem>
            <CommandItem value="model integrity validation workbook" onSelect={() => set({ commandOpen: false, integrityOpen: true })}>
              <BadgeCheck /> View model integrity check
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading={project.name}>
            {projectTabs(project.id).map((t) => (
              <CommandItem key={t.href} value={`${project.name} ${t.label}`} onSelect={() => go(t.href)}>
                <t.icon /> {t.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Scenarios">
            {scenarios
              .filter((s) => s.projectId === project.id)
              .map((s) => (
                <CommandItem
                  key={s.id}
                  value={`scenario ${s.code} ${s.name}`}
                  onSelect={() => {
                    setActive(project.id, s.id);
                    go(`/projects/${project.id}/scenarios?s=${s.id}`);
                  }}
                >
                  <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: s.color }}>
                    {s.code}
                  </span>
                  {s.name}
                </CommandItem>
              ))}
          </CommandGroup>
          <CommandGroup heading="Projects">
            {projects.map((p) => (
              <CommandItem key={p.id} value={`project ${p.name} ${p.location}`} onSelect={() => go(`/projects/${p.id}`)}>
                <FolderKanban /> {p.name}
                <CommandShortcut>{p.city}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Navigate">
            {[...workspaceNav, adminNav].map((n) => (
              <CommandItem key={n.href} value={`go ${n.label}`} onSelect={() => go(n.href)}>
                <n.icon /> {n.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Switch role">
            {ROLES.map((r) => (
              <CommandItem
                key={r.id}
                value={`role ${r.title}`}
                onSelect={() => {
                  setRole(r.id);
                  go(r.home);
                }}
              >
                <UserCog /> {r.title}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
