import {
  Building2,
  ChartColumn,
  CirclePlus,
  Coins,
  FileText,
  FolderKanban,
  GitCompareArrows,
  LayoutDashboard,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Waypoints,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  match?: "exact" | "prefix";
}

export const projectTabs = (id: string): (NavItem & { key: string })[] => [
  { key: "overview", label: "Overview", href: `/projects/${id}`, icon: Building2, match: "exact" },
  { key: "model", label: "Financial Model", href: `/projects/${id}/model`, icon: SlidersHorizontal },
  { key: "costs", label: "Costs & Revenue", href: `/projects/${id}/costs`, icon: Coins },
  { key: "cashflow", label: "Cash Flow", href: `/projects/${id}/cashflow`, icon: ChartColumn },
  { key: "scenarios", label: "Scenarios", href: `/projects/${id}/scenarios`, icon: Waypoints },
  { key: "compare", label: "Compare", href: `/projects/${id}/compare`, icon: GitCompareArrows },
  { key: "insights", label: "AI Insights", href: `/projects/${id}/insights`, icon: Sparkles },
  { key: "reports", label: "Reports", href: `/projects/${id}/reports`, icon: FileText },
];

export const workspaceNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", href: "/projects", icon: FolderKanban, match: "exact" },
  { label: "New project", href: "/projects/new", icon: CirclePlus },
];

export const adminNav: NavItem = { label: "Admin settings", href: "/admin", icon: Settings2 };

export function isActive(pathname: string, item: NavItem) {
  if (item.match === "exact") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}
