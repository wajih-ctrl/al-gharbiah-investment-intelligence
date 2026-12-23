"use client";

import { BadgeCheck, Check, FlaskConical, Lock, Minus, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Container } from "@/components/kit/container";
import { PageHeader, Panel } from "@/components/kit/page";
import { Provenance } from "@/components/kit/provenance";
import { RoleAvatar } from "@/components/shell/role-menu";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Project, ProjectStatus } from "@/lib/data/projects";
import { pct } from "@/lib/format";
import { baseResult, useRole } from "@/lib/results";
import { ROLES, ROLE_BY_ID, type RoleId } from "@/lib/roles";
import { useApp, type AdminState } from "@/lib/store";
import { cn } from "@/lib/utils";

const STATUSES: ProjectStatus[] = ["Concept", "Pipeline", "Feasibility", "Under review", "Approved", "Archived"];

const PERMS: { label: string; test: (r: (typeof ROLES)[number]) => boolean | "partial" }[] = [
  { label: "View dashboards, projects & reports", test: () => true },
  { label: "Edit model assumptions", test: (r) => (r.canEditAssumptions ? (r.editableGroups ? "partial" : true) : false) },
  { label: "Create, edit & delete scenarios", test: (r) => r.canManageScenarios },
  { label: "Select preferred scenario", test: (r) => r.canSelectPreferred },
  { label: "Generate investment reports", test: (r) => r.canGenerateReports },
  { label: "Ask the AI analyst", test: () => true },
  { label: "Admin settings", test: (r) => r.canAdmin },
];

export default function AdminPage() {
  const role = useRole();
  const setRole = useApp((s) => s.setRole);
  const projects = useApp((s) => s.projects);
  const scenarios = useApp((s) => s.scenarios);
  const admin = useApp((s) => s.admin);
  const setAdmin = useApp((s) => s.setAdmin);
  const updateProject = useApp((s) => s.updateProject);
  const deleteProject = useApp((s) => s.deleteProject);
  const resetDemo = useApp((s) => s.resetDemo);
  const log = useApp((s) => s.log);
  const [confirm, setConfirm] = useState<Project | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [newCat, setNewCat] = useState({ name: "", type: "Cost" as AdminState["categories"][number]["type"], basis: "" });
  const [newComp, setNewComp] = useState({ name: "", kind: "For sale", unit: "SAR/sqm", rate: 3000 });

  if (!role.canAdmin) {
    return (
      <Container>
        <div className="mx-auto mt-10 max-w-lg rounded-3xl border bg-card p-10 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-navy-900 text-gold">
            <Lock className="size-6" />
          </div>
          <h1 className="mt-5 text-[22px] font-semibold text-navy-900">Administrator access only</h1>
          <p className="mt-2 text-[13.5px] text-muted-foreground">You are signed in as {role.title}. Switch to the Administrator role to manage projects, users, categories and templates.</p>
          <Button
            className="mt-6 bg-gold text-navy-900 hover:bg-gold/90"
            onClick={() => {
              setRole("admin");
              toast.success("Now viewing as Administrator");
            }}
          >
            <ShieldCheck /> Switch to Administrator
          </Button>
        </div>
      </Container>
    );
  }

  const upd = <K extends keyof AdminState>(k: K, rows: AdminState[K], what: string) => {
    setAdmin({ [k]: rows } as Partial<AdminState>);
    log({ kind: "admin", what });
  };

  return (
    <Container className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Admin settings"
        description="Manage demo projects, user roles, financial categories, project components and model templates. Changes apply to this browser session."
        actions={
          <Button variant="outline" onClick={() => setResetOpen(true)}>
            <RotateCcw /> Reset demo data
          </Button>
        }
      />

      <Tabs defaultValue="projects" className="gap-5">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="roles">Roles & users</TabsTrigger>
          <TabsTrigger value="categories">Financial categories</TabsTrigger>
          <TabsTrigger value="components">Components</TabsTrigger>
          <TabsTrigger value="templates">Model templates</TabsTrigger>
        </TabsList>

        <TabsContent value="projects">
          <Panel title="Projects" description={`${projects.length} projects · ${scenarios.length} scenarios in session`} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-[13px]">
                <thead>
                  <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                    <th className="px-5 py-2.5 text-left font-medium">Project</th>
                    <th className="px-3 py-2.5 text-left font-medium">Engine</th>
                    <th className="px-3 py-2.5 text-left font-medium">Status</th>
                    <th className="px-3 py-2.5 text-right font-medium">Scenarios</th>
                    <th className="px-3 py-2.5 text-right font-medium">Base equity IRR</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.id} className="border-b border-border/60">
                      <td className="px-5 py-2.5">
                        <Link href={`/projects/${p.id}`} className="flex items-center gap-3">
                          <img src={p.image} alt="" className="size-9 rounded-lg object-cover" />
                          <span>
                            <span className="block font-semibold text-navy-900 hover:underline">{p.name}</span>
                            <span className="block text-[11.5px] text-muted-foreground">
                              {p.type} · {p.location}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Provenance kind={p.engine === "corniche" ? "workbook" : p.dataSource === "user" ? "user" : "illustrative"} detail={p.engine === "corniche" ? "Validated workbook engine" : "Simplified illustrative engine"} />
                      </td>
                      <td className="px-3 py-2.5">
                        <Select
                          value={p.status}
                          onValueChange={(v) => {
                            updateProject(p.id, { status: v as ProjectStatus });
                            log({ kind: "admin", what: `Changed ${p.name} status to ${v}`, projectId: p.id });
                            toast.success(`${p.name} → ${v}`);
                          }}
                        >
                          <SelectTrigger size="sm" className="w-[150px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular">{scenarios.filter((s) => s.projectId === p.id).length}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular">{pct(baseResult(p).metrics.equityIrr, 2)}</td>
                      <td className="px-5 py-2.5 text-right">
                        {p.id === "al-corniche" ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground">
                            <Lock className="size-3.5" /> Protected
                          </span>
                        ) : (
                          <Button size="sm" variant="ghost" className="text-negative hover:text-negative" onClick={() => setConfirm(p)}>
                            <Trash2 /> Delete
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="roles" className="space-y-6">
          <Panel title="Role permissions" description="What each role can do in the prototype">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[12.5px]">
                <thead>
                  <tr className="border-b">
                    <th className="py-2.5 pr-4 text-left text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Permission</th>
                    {ROLES.map((r) => (
                      <th key={r.id} className="px-2 py-2.5 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <RoleAvatar initials={r.initials} className="size-7 ring-0" />
                          <span className="text-[11px] leading-tight font-semibold text-navy-900">{r.title}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMS.map((p) => (
                    <tr key={p.label} className="border-b border-border/60">
                      <td className="py-2.5 pr-4 font-medium text-navy-900">{p.label}</td>
                      {ROLES.map((r) => {
                        const v = p.test(r);
                        return (
                          <td key={r.id} className="px-2 py-2.5 text-center">
                            {v === true ? (
                              <span className="inline-grid size-6 place-items-center rounded-full bg-positive/10 text-positive">
                                <Check className="size-3.5" />
                              </span>
                            ) : v === "partial" ? (
                              <span className="inline-flex rounded-full bg-gold-soft px-2 py-0.5 text-[10.5px] font-semibold text-gold-deep">Development only</span>
                            ) : (
                              <span className="inline-grid size-6 place-items-center rounded-full bg-muted text-muted-foreground">
                                <Minus className="size-3.5" />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Users" description="Demo directory — assign roles and deactivate accounts" bodyClassName="p-0">
            <table className="w-full text-[13px]">
              <tbody>
                {admin.users.map((u) => (
                  <tr key={u.id} className="border-b border-border/60 last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <RoleAvatar initials={u.name.split(" ").map((x) => x[0]).join("").slice(0, 2)} className="ring-0" />
                        <span>
                          <span className="block font-semibold text-navy-900">{u.name}</span>
                          <span className="block text-[11.5px] text-muted-foreground">{u.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Select value={u.role} onValueChange={(v) => upd("users", admin.users.map((x) => (x.id === u.id ? { ...x, role: v as RoleId } : x)), `Assigned ${u.name} to ${ROLE_BY_ID[v as RoleId].title}`)}>
                        <SelectTrigger size="sm" className="w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((r) => (
                            <SelectItem key={r.id} value={r.id}>
                              {r.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <label className="inline-flex items-center gap-2 text-[12px] text-muted-foreground">
                        {u.active ? "Active" : "Inactive"}
                        <Switch checked={u.active} onCheckedChange={(c) => upd("users", admin.users.map((x) => (x.id === u.id ? { ...x, active: c } : x)), `${c ? "Activated" : "Deactivated"} ${u.name}`)} />
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </TabsContent>

        <TabsContent value="categories">
          <Panel title="Financial categories" description="Cost, revenue and financing lines available to project models" bodyClassName="p-0">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 text-left font-medium">Category</th>
                  <th className="px-3 py-2.5 text-left font-medium">Type</th>
                  <th className="px-3 py-2.5 text-left font-medium">Basis</th>
                  <th className="px-5 py-2.5 text-right font-medium">Active</th>
                </tr>
              </thead>
              <tbody>
                {admin.categories.map((c) => (
                  <tr key={c.id} className={cn("border-b border-border/60", !c.active && "opacity-50")}>
                    <td className="px-5 py-2.5 font-medium text-navy-900">{c.name}</td>
                    <td className="px-3 py-2.5">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", c.type === "Cost" ? "bg-navy-800/[0.07] text-navy-800" : c.type === "Revenue" ? "bg-positive/10 text-positive" : "bg-gold-soft text-gold-deep")}>{c.type}</span>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{c.basis}</td>
                    <td className="px-5 py-2.5 text-right">
                      <Switch checked={c.active} onCheckedChange={(v) => upd("categories", admin.categories.map((x) => (x.id === c.id ? { ...x, active: v } : x)), `${v ? "Enabled" : "Disabled"} category ${c.name}`)} />
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/20">
                  <td className="px-5 py-3">
                    <Input value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="New category name" className="h-8" />
                  </td>
                  <td className="px-3 py-3">
                    <Select value={newCat.type} onValueChange={(v) => setNewCat({ ...newCat, type: v as typeof newCat.type })}>
                      <SelectTrigger size="sm" className="w-[130px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(["Cost", "Revenue", "Financing"] as const).map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-3">
                    <Input value={newCat.basis} onChange={(e) => setNewCat({ ...newCat, basis: e.target.value })} placeholder="e.g. % of hard cost" className="h-8" />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="sm"
                      disabled={!newCat.name.trim()}
                      onClick={() => {
                        upd("categories", [...admin.categories, { id: `c-${Date.now()}`, name: newCat.name.trim(), type: newCat.type, basis: newCat.basis.trim() || "—", active: true }], `Added category ${newCat.name.trim()}`);
                        toast.success(`Category “${newCat.name.trim()}” added`);
                        setNewCat({ name: "", type: "Cost", basis: "" });
                      }}
                    >
                      <Plus /> Add
                    </Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </Panel>
        </TabsContent>

        <TabsContent value="components">
          <Panel title="Project components" description="Building blocks offered in the new-project wizard, with default construction rates" bodyClassName="p-0">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b bg-muted/40 text-[11px] tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 text-left font-medium">Component</th>
                  <th className="px-3 py-2.5 text-left font-medium">Kind</th>
                  <th className="px-3 py-2.5 text-right font-medium">Default rate</th>
                  <th className="px-5 py-2.5 text-right font-medium">Active</th>
                </tr>
              </thead>
              <tbody>
                {admin.components.map((c) => (
                  <tr key={c.id} className={cn("border-b border-border/60", !c.active && "opacity-50")}>
                    <td className="px-5 py-2.5 font-medium text-navy-900">{c.name}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{c.kind}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Input
                          type="number"
                          value={c.defaultRate}
                          onChange={(e) => setAdmin({ components: admin.components.map((x) => (x.id === c.id ? { ...x, defaultRate: Number(e.target.value) || 0 } : x)) })}
                          className="h-8 w-28 text-right tabular"
                        />
                        <span className="text-[11px] text-muted-foreground">{c.unit}</span>
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <Switch checked={c.active} onCheckedChange={(v) => upd("components", admin.components.map((x) => (x.id === c.id ? { ...x, active: v } : x)), `${v ? "Enabled" : "Disabled"} component ${c.name}`)} />
                    </td>
                  </tr>
                ))}
                <tr className="bg-muted/20">
                  <td className="px-5 py-3">
                    <Input value={newComp.name} onChange={(e) => setNewComp({ ...newComp, name: e.target.value })} placeholder="New component" className="h-8" />
                  </td>
                  <td className="px-3 py-3">
                    <Select value={newComp.kind} onValueChange={(v) => setNewComp({ ...newComp, kind: v })}>
                      <SelectTrigger size="sm" className="w-[130px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["For sale", "Leased", "Operated"].map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Input type="number" value={newComp.rate} onChange={(e) => setNewComp({ ...newComp, rate: Number(e.target.value) || 0 })} className="ml-auto h-8 w-28 text-right" />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Button
                      size="sm"
                      disabled={!newComp.name.trim()}
                      onClick={() => {
                        upd("components", [...admin.components, { id: `k-${Date.now()}`, name: newComp.name.trim(), kind: newComp.kind, unit: newComp.unit, defaultRate: newComp.rate, active: true }], `Added component ${newComp.name.trim()}`);
                        toast.success(`Component “${newComp.name.trim()}” added`);
                        setNewComp({ name: "", kind: "For sale", unit: "SAR/sqm", rate: 3000 });
                      }}
                    >
                      <Plus /> Add
                    </Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </Panel>
        </TabsContent>

        <TabsContent value="templates">
          <div className="grid gap-4 md:grid-cols-2">
            {admin.templates.map((t) => (
              <div key={t.id} className="rounded-2xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[15px] font-semibold text-navy-900">{t.name}</div>
                    <div className="text-[12px] text-muted-foreground">
                      {t.type} · {t.engine}
                    </div>
                  </div>
                  {t.validated ? (
                    <span className="flex items-center gap-1 rounded-full bg-positive/10 px-2.5 py-0.5 text-[11px] font-semibold text-positive">
                      <BadgeCheck className="size-3.5" /> Validated
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-gold-deep">
                      <FlaskConical className="size-3.5" /> Illustrative
                    </span>
                  )}
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-muted-foreground">{t.description}</p>
                <div className="mt-4 flex gap-2">
                  {t.validated ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href="/projects/al-corniche/model">Open reference model</Link>
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="outline">
                      <Link href="/projects/new">Use in new project</Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {confirm?.name}?</DialogTitle>
            <DialogDescription>The project and its scenarios will be removed from this session. Use “Reset demo data” to restore seeded projects.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!confirm) return;
                deleteProject(confirm.id);
                log({ kind: "admin", what: `Deleted project ${confirm.name}` });
                toast.success(`${confirm.name} deleted`);
                setConfirm(null);
              }}
            >
              <Trash2 /> Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>All projects, scenarios, reports, activity and admin settings return to the seeded demo state. Your current role is kept.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                resetDemo();
                setResetOpen(false);
                toast.success("Demo data reset");
              }}
            >
              <RotateCcw /> Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Container>
  );
}
