"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { SCENARIO_COLORS, SEED_PROJECTS, SEED_SCENARIOS, type Project, type Scenario } from "./data/projects";
import { ZERO_LEVERS, type DeepPartial, type Levers } from "./levers";
import type { Assumptions } from "./engine/types";
import { ROLE_BY_ID, type RoleId } from "./roles";

export interface Activity {
  id: string;
  at: string;
  who: string;
  what: string;
  projectId?: string;
  scenarioId?: string;
  kind: "scenario" | "assumption" | "report" | "project" | "decision" | "admin";
}

export interface ReportRecord {
  id: string;
  projectId: string;
  scenarioId: string;
  compareIds: string[];
  audience: "Board" | "Investment Committee" | "Management";
  sections: string[];
  createdAt: string;
  author: string;
  title: string;
}

export interface AdminState {
  categories: { id: string; name: string; type: "Cost" | "Revenue" | "Financing"; basis: string; active: boolean }[];
  components: { id: string; name: string; kind: string; unit: string; defaultRate: number; active: boolean }[];
  templates: { id: string; name: string; type: string; engine: string; validated: boolean; description: string }[];
  users: { id: string; name: string; email: string; role: RoleId; active: boolean }[];
}

const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}`;

const ADMIN_SEED: AdminState = {
  categories: [
    { id: "c1", name: "Land acquisition", type: "Cost", basis: "SAR/sqm of gross land", active: true },
    { id: "c2", name: "Construction — buildings", type: "Cost", basis: "SAR/sqm BUA", active: true },
    { id: "c3", name: "Parking & infrastructure", type: "Cost", basis: "SAR/sqm parking area", active: true },
    { id: "c4", name: "Contingency", type: "Cost", basis: "% of hard cost", active: true },
    { id: "c5", name: "Design & approvals", type: "Cost", basis: "% of hard cost", active: true },
    { id: "c6", name: "Development management fee", type: "Cost", basis: "% of hard cost", active: true },
    { id: "c7", name: "Off-plan sales", type: "Revenue", basis: "SAR/sqm saleable", active: true },
    { id: "c8", name: "Completed-unit sales", type: "Revenue", basis: "SAR/sqm saleable", active: true },
    { id: "c9", name: "Hotel operations", type: "Revenue", basis: "ADR × occupancy × keys", active: true },
    { id: "c10", name: "Office leasing", type: "Revenue", basis: "SAR/sqm NLA p.a.", active: true },
    { id: "c11", name: "Senior debt", type: "Financing", basis: "SAIBOR + margin", active: true },
    { id: "c12", name: "Fund fees", type: "Financing", basis: "% of equity", active: true },
  ],
  components: [
    { id: "k1", name: "Residential apartments", kind: "For sale", unit: "SAR/sqm", defaultRate: 5000, active: true },
    { id: "k2", name: "Hotel (upscale)", kind: "Operated", unit: "SAR/sqm", defaultRate: 17734, active: true },
    { id: "k3", name: "Grade-A offices", kind: "Leased", unit: "SAR/sqm", defaultRate: 3500, active: true },
    { id: "k4", name: "Villas & townhouses", kind: "For sale", unit: "SAR/sqm", defaultRate: 3000, active: true },
    { id: "k5", name: "Retail podium", kind: "Leased", unit: "SAR/sqm", defaultRate: 4200, active: false },
    { id: "k6", name: "Serviced apartments", kind: "Operated", unit: "SAR/sqm", defaultRate: 7500, active: false },
  ],
  templates: [
    { id: "t1", name: "Mixed-use (Al Corniche structure)", type: "Mixed-use", engine: "Validated workbook engine", validated: true, description: "Monthly model reconciled to Al Corniche Project_20261218.xlsm — escrow, milestone collections, hotel P&L, cash sweep, incentive." },
    { id: "t2", name: "Residential for-sale", type: "Residential", engine: "Simplified illustrative", validated: false, description: "Straight-line construction, even off-plan collections, 24-month completed-unit sales." },
    { id: "t3", name: "Commercial lease & hold", type: "Commercial", engine: "Simplified illustrative", validated: false, description: "Office/retail NOI with occupancy ramp and cap-rate exit." },
    { id: "t4", name: "Hospitality", type: "Hospitality", engine: "Simplified illustrative", validated: false, description: "Keys × ADR × occupancy with departmental and undistributed cost ratios." },
  ],
  users: [
    { id: "u1", name: "Faisal Al-Harbi", email: "f.alharbi@algharbiah.demo", role: "director", active: true },
    { id: "u2", name: "Noura Al-Qahtani", email: "n.alqahtani@algharbiah.demo", role: "analyst", active: true },
    { id: "u3", name: "Omar Bakr", email: "o.bakr@algharbiah.demo", role: "devmanager", active: true },
    { id: "u4", name: "Board Member", email: "board@algharbiah.demo", role: "board", active: true },
    { id: "u5", name: "Platform Admin", email: "admin@algharbiah.demo", role: "admin", active: true },
  ],
};

const ACTIVITY_SEED: Activity[] = [
  { id: "a1", at: "2026-12-21T08:00:00.000Z", who: "Noura Al-Qahtani", what: "Imported Al Corniche base case from workbook v20261218", projectId: "al-corniche", kind: "project" },
  { id: "a2", at: "2026-12-21T08:20:00.000Z", who: "Noura Al-Qahtani", what: "Created illustrative scenarios B–E for stress testing", projectId: "al-corniche", kind: "scenario" },
  { id: "a3", at: "2026-12-22T11:05:00.000Z", who: "Omar Bakr", what: "Flagged hotel construction cost (SAR 17,734/sqm) for review", projectId: "al-corniche", kind: "assumption" },
];

interface State {
  role: RoleId | null;
  projects: Project[];
  scenarios: Scenario[];
  preferred: Record<string, string>;
  active: Record<string, string>;
  compare: Record<string, string[]>;
  activity: Activity[];
  reports: ReportRecord[];
  admin: AdminState;
  presenting: boolean;
  hydrated: boolean;

  setRole: (r: RoleId | null) => void;
  setPresenting: (v: boolean) => void;
  log: (a: Omit<Activity, "id" | "at" | "who">) => void;

  addProject: (p: Project) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  createScenario: (input: {
    projectId: string;
    name: string;
    description?: string;
    levers?: Levers;
    overrides?: DeepPartial<Assumptions>;
    fromId?: string;
  }) => string;
  updateScenario: (id: string, patch: Partial<Pick<Scenario, "name" | "description" | "levers" | "overrides" | "color">>) => void;
  duplicateScenario: (id: string) => string | undefined;
  deleteScenario: (id: string) => void;
  setPreferred: (projectId: string, scenarioId: string) => void;
  setActive: (projectId: string, scenarioId: string) => void;
  setCompare: (projectId: string, ids: string[]) => void;

  addReport: (r: Omit<ReportRecord, "id" | "createdAt" | "author">) => string;
  setAdmin: (patch: Partial<AdminState>) => void;
  resetDemo: () => void;
}

const initial = () => ({
  role: null as RoleId | null,
  projects: SEED_PROJECTS,
  scenarios: SEED_SCENARIOS,
  preferred: {} as Record<string, string>,
  active: { "al-corniche": "corniche-a" } as Record<string, string>,
  compare: { "al-corniche": ["corniche-a", "corniche-b"] } as Record<string, string[]>,
  activity: ACTIVITY_SEED,
  reports: [] as ReportRecord[],
  admin: ADMIN_SEED,
  presenting: false,
  hydrated: false,
});

function nextCode(existing: Scenario[]) {
  const used = new Set(existing.map((s) => s.code));
  for (let i = 0; i < 26; i++) {
    const c = String.fromCharCode(65 + i);
    if (!used.has(c)) return c;
  }
  return `S${existing.length + 1}`;
}

export const useApp = create<State>()(
  persist(
    (set, get) => ({
      ...initial(),

      setRole: (r) => set({ role: r }),
      setPresenting: (v) => set({ presenting: v }),
      log: (a) => {
        const role = get().role;
        const who = role ? ROLE_BY_ID[role].person : "System";
        set((s) => ({ activity: [{ ...a, id: uid("act"), at: new Date().toISOString(), who }, ...s.activity].slice(0, 60) }));
      },

      addProject: (p) => {
        set((s) => ({ projects: [p, ...s.projects] }));
        const base: Scenario = {
          id: uid("scn"),
          projectId: p.id,
          code: "A",
          name: "Base Case",
          description: "Initial illustrative assumptions captured at project creation.",
          levers: { ...ZERO_LEVERS },
          overrides: {},
          isBase: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          author: get().role ? ROLE_BY_ID[get().role!].person : "System",
          color: SCENARIO_COLORS[0],
        };
        set((s) => ({ scenarios: [...s.scenarios, base], active: { ...s.active, [p.id]: base.id } }));
        get().log({ kind: "project", what: `Created project ${p.name}`, projectId: p.id });
      },
      updateProject: (id, patch) => set((s) => ({ projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteProject: (id) =>
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          scenarios: s.scenarios.filter((x) => x.projectId !== id),
        })),

      createScenario: ({ projectId, name, description, levers, overrides, fromId }) => {
        const s = get();
        const siblings = s.scenarios.filter((x) => x.projectId === projectId);
        const from = fromId ? s.scenarios.find((x) => x.id === fromId) : undefined;
        const id = uid("scn");
        const sc: Scenario = {
          id,
          projectId,
          code: nextCode(siblings),
          name,
          description: description ?? "",
          levers: levers ?? (from ? { ...from.levers } : { ...ZERO_LEVERS }),
          overrides: overrides ?? (from ? structuredClone(from.overrides) : {}),
          isBase: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          author: s.role ? ROLE_BY_ID[s.role].person : "System",
          color: SCENARIO_COLORS[siblings.length % SCENARIO_COLORS.length],
        };
        set((st) => ({ scenarios: [...st.scenarios, sc], active: { ...st.active, [projectId]: id } }));
        get().log({ kind: "scenario", what: `Created scenario ${sc.code} — ${name}`, projectId, scenarioId: id });
        return id;
      },
      updateScenario: (id, patch) => {
        set((s) => ({
          scenarios: s.scenarios.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x)),
        }));
      },
      duplicateScenario: (id) => {
        const src = get().scenarios.find((x) => x.id === id);
        if (!src) return;
        return get().createScenario({
          projectId: src.projectId,
          name: `${src.name} (copy)`,
          description: src.description,
          levers: { ...src.levers },
          overrides: structuredClone(src.overrides),
        });
      },
      deleteScenario: (id) => {
        const sc = get().scenarios.find((x) => x.id === id);
        if (!sc || sc.isBase) return;
        set((s) => {
          const active = { ...s.active };
          if (active[sc.projectId] === id) delete active[sc.projectId];
          const preferred = { ...s.preferred };
          if (preferred[sc.projectId] === id) delete preferred[sc.projectId];
          const compare = { ...s.compare, [sc.projectId]: (s.compare[sc.projectId] ?? []).filter((c) => c !== id) };
          return { scenarios: s.scenarios.filter((x) => x.id !== id), active, preferred, compare };
        });
        get().log({ kind: "scenario", what: `Deleted scenario ${sc.code} — ${sc.name}`, projectId: sc.projectId });
      },
      setPreferred: (projectId, scenarioId) => {
        set((s) => ({ preferred: { ...s.preferred, [projectId]: scenarioId } }));
        const sc = get().scenarios.find((x) => x.id === scenarioId);
        get().log({ kind: "decision", what: `Selected ${sc?.code} — ${sc?.name} as preferred scenario`, projectId, scenarioId });
      },
      setActive: (projectId, scenarioId) => set((s) => ({ active: { ...s.active, [projectId]: scenarioId } })),
      setCompare: (projectId, ids) => set((s) => ({ compare: { ...s.compare, [projectId]: ids } })),

      addReport: (r) => {
        const id = uid("rpt");
        const role = get().role;
        set((s) => ({
          reports: [{ ...r, id, createdAt: new Date().toISOString(), author: role ? ROLE_BY_ID[role].person : "System" }, ...s.reports],
        }));
        get().log({ kind: "report", what: `Generated "${r.title}"`, projectId: r.projectId, scenarioId: r.scenarioId });
        return id;
      },
      setAdmin: (patch) => set((s) => ({ admin: { ...s.admin, ...patch } })),
      resetDemo: () => set({ ...initial(), role: get().role, hydrated: true }),
    }),
    {
      name: "algharbiah-aiip-session",
      version: 3,
      storage: createJSONStorage(() => sessionStorage),
      skipHydration: true,
      partialize: (s) => ({
        role: s.role,
        projects: s.projects,
        scenarios: s.scenarios,
        preferred: s.preferred,
        active: s.active,
        compare: s.compare,
        activity: s.activity,
        reports: s.reports,
        admin: s.admin,
      }),
    },
  ),
);
