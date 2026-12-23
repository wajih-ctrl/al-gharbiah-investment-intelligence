export type RoleId = "director" | "analyst" | "devmanager" | "board" | "admin";

export interface RoleDef {
  id: RoleId;
  title: string;
  titleAr: string;
  person: string;
  initials: string;
  focus: string;
  bullets: string[];
  home: string;
  canEditAssumptions: boolean;
  /** groups this role may edit (empty = all when canEditAssumptions) */
  editableGroups?: string[];
  canManageScenarios: boolean;
  canSelectPreferred: boolean;
  canGenerateReports: boolean;
  canAdmin: boolean;
}

export const ROLES: RoleDef[] = [
  {
    id: "director",
    title: "Investment Director",
    titleAr: "مدير الاستثمار",
    person: "Faisal Al-Harbi",
    initials: "FH",
    focus: "Feasibility, returns and the investment decision",
    bullets: ["Compare scenarios side by side", "Select the preferred case", "Brief the board"],
    home: "/dashboard",
    canEditAssumptions: true,
    canManageScenarios: true,
    canSelectPreferred: true,
    canGenerateReports: true,
    canAdmin: false,
  },
  {
    id: "analyst",
    title: "Financial Analyst",
    titleAr: "المحلل المالي",
    person: "Noura Al-Qahtani",
    initials: "NQ",
    focus: "Assumptions, scenarios and model integrity",
    bullets: ["Edit every model assumption", "Build and recalculate scenarios", "Reconcile with the workbook"],
    home: "/projects/al-corniche/model",
    canEditAssumptions: true,
    canManageScenarios: true,
    canSelectPreferred: false,
    canGenerateReports: true,
    canAdmin: false,
  },
  {
    id: "devmanager",
    title: "Development Manager",
    titleAr: "مدير التطوير",
    person: "Omar Bakr",
    initials: "OB",
    focus: "Construction costs, programme and components",
    bullets: ["Review cost build-up by component", "Test cost and delay scenarios", "Track the delivery programme"],
    home: "/projects/al-corniche/costs",
    canEditAssumptions: true,
    editableGroups: ["development"],
    canManageScenarios: true,
    canSelectPreferred: false,
    canGenerateReports: false,
    canAdmin: false,
  },
  {
    id: "board",
    title: "Management / Board",
    titleAr: "الإدارة / مجلس الإدارة",
    person: "Board Member",
    initials: "BM",
    focus: "Executive summaries, risks and decisions",
    bullets: ["Read-only executive view", "Review investment summaries", "Ask the AI analyst"],
    home: "/dashboard",
    canEditAssumptions: false,
    canManageScenarios: false,
    canSelectPreferred: false,
    canGenerateReports: true,
    canAdmin: false,
  },
  {
    id: "admin",
    title: "Administrator",
    titleAr: "مسؤول النظام",
    person: "Platform Admin",
    initials: "PA",
    focus: "Projects, roles, categories and templates",
    bullets: ["Manage demo projects", "Configure roles & permissions", "Maintain model templates"],
    home: "/admin",
    canEditAssumptions: true,
    canManageScenarios: true,
    canSelectPreferred: true,
    canGenerateReports: true,
    canAdmin: true,
  },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r])) as Record<RoleId, RoleDef>;

export function canEditGroup(role: RoleDef, group: string) {
  if (!role.canEditAssumptions) return false;
  if (!role.editableGroups) return true;
  return role.editableGroups.includes(group);
}
