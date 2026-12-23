import { AL_CORNICHE_BASE } from "./engine/defaults";
import type { Assumptions } from "./engine/types";
import { BRAND_IMAGES, type Project, type ProjectComponent, type ProjectType } from "./data/projects";

export interface NewProjectForm {
  name: string;
  city: string;
  district: string;
  type: ProjectType;
  description: string;
  startYear: number;
  investmentPeriod: number; // years
  landArea: number;
  far: number;
  hotelPct: number; // % of GFA
  officePct: number; // % of GFA
  unitSize: number;
  constructionMonths: number;
  landRate: number;
  resiCost: number;
  hotelCost: number;
  officeCost: number;
  salePrice: number;
  offPlanShare: number; // %
  adr: number;
  occupancy: number; // % stabilised
  rent: number;
  cashEquity: number; // SAR M
  interestRate: number; // all-in %
  exitCap: number; // %
  image: string;
}

export const TYPE_PRESETS: Record<ProjectType, Partial<NewProjectForm>> = {
  "Mixed-use": { hotelPct: 12, officePct: 8, far: 4, unitSize: 160, salePrice: 12500, resiCost: 4200, landRate: 6000, constructionMonths: 36, investmentPeriod: 7, offPlanShare: 40, cashEquity: 80 },
  Residential: { hotelPct: 0, officePct: 0, far: 1.2, unitSize: 350, salePrice: 7800, resiCost: 3000, landRate: 1100, constructionMonths: 30, investmentPeriod: 5, offPlanShare: 60, cashEquity: 10 },
  Commercial: { hotelPct: 0, officePct: 100, far: 3, unitSize: 150, salePrice: 0, officeCost: 4000, rent: 1250, landRate: 4500, constructionMonths: 30, investmentPeriod: 7, offPlanShare: 0, cashEquity: 120, exitCap: 8.5 },
  Hospitality: { hotelPct: 100, officePct: 0, far: 2.5, unitSize: 150, salePrice: 0, hotelCost: 11000, adr: 1100, occupancy: 68, landRate: 4000, constructionMonths: 30, investmentPeriod: 7, offPlanShare: 0, cashEquity: 150, exitCap: 7.5 },
};

export const DEFAULT_FORM: NewProjectForm = {
  name: "",
  city: "Jeddah",
  district: "",
  type: "Mixed-use",
  description: "",
  startYear: 2027,
  investmentPeriod: 7,
  landArea: 25000,
  far: 4,
  hotelPct: 12,
  officePct: 8,
  unitSize: 160,
  constructionMonths: 36,
  landRate: 6000,
  resiCost: 4200,
  hotelCost: 12000,
  officeCost: 3500,
  salePrice: 12500,
  offPlanShare: 40,
  adr: 950,
  occupancy: 65,
  rent: 1600,
  cashEquity: 80,
  interestRate: 8.5,
  exitCap: 8,
  image: BRAND_IMAGES.c,
};

export const COVER_CHOICES = [BRAND_IMAGES.c, BRAND_IMAGES.d, BRAND_IMAGES.a, BRAND_IMAGES.b, BRAND_IMAGES.hero, BRAND_IMAGES.kingdom];

export function derive(f: NewProjectForm) {
  const gfa = f.landArea * f.far;
  const hotelShare = Math.min(1, f.hotelPct / 100);
  const officeShare = Math.min(1 - hotelShare, f.officePct / 100);
  const resiShare = Math.max(0, 1 - hotelShare - officeShare);
  const hotelBua = gfa * hotelShare;
  const officeBua = gfa * officeShare;
  const resiBua = gfa * resiShare;
  const keys = Math.round(hotelBua / 85);
  const nla = officeBua * 0.86;
  const efficiency = 0.82;
  const units = f.unitSize > 0 ? (resiBua * efficiency) / f.unitSize : 0;
  return { gfa, hotelShare, officeShare, resiShare, hotelBua, officeBua, resiBua, keys, nla, units, efficiency };
}

export function buildAssumptions(f: NewProjectForm): Assumptions {
  const d = derive(f);
  const a = structuredClone(AL_CORNICHE_BASE);
  const months = f.investmentPeriod * 12;
  const ops = Math.max(12, months - 12 - f.constructionMonths);
  const rate = f.interestRate / 100;
  a.development = {
    ...a.development,
    landArea: f.landArea,
    landRate: f.landRate,
    gfa: d.gfa,
    hotelShare: d.hotelShare,
    officeShare: d.officeShare,
    hotelCost: f.hotelCost,
    officeCost: f.officeCost,
    resiCost: f.resiCost,
    landscapingArea: f.landArea * 0.25,
    landscapingRate: 450,
    podiumArea: 0,
    surfaceArea: f.landArea * 0.1,
    basementArea: d.gfa * 0.12,
    basementRate: 2200,
    constructionDuration: f.constructionMonths,
    operationsDuration: ops,
    softPct: 0.04,
    dmfPct: 0.06,
  };
  a.residential = {
    ...a.residential,
    efficiency: d.efficiency,
    unitSize: f.unitSize,
    offPlanPrice: f.salePrice,
    offPlanShare: f.offPlanShare / 100,
    postDevPremium: 0.06,
  };
  const occ = f.occupancy / 100;
  a.hotel = { ...a.hotel, keys: d.keys, adr: f.adr, occupancyY1: Math.max(0.2, occ - 0.12), occupancyY2: Math.max(0.2, occ - 0.06), occupancyY3: occ };
  a.office = { ...a.office, nla: d.nla, rent: f.rent };
  a.financing = {
    ...a.financing,
    alGharbiahEquity: f.cashEquity * 1e6,
    otherInvestorEquity: 0,
    saibor: Math.max(0, rate - a.financing.margin),
    exitCapRate: f.exitCap / 100,
  };
  return a;
}

export function components(f: NewProjectForm): ProjectComponent[] {
  const d = derive(f);
  const out: ProjectComponent[] = [];
  if (d.resiBua > 0) out.push({ kind: "residential", label: "Residential units", value: Math.round(d.units).toLocaleString(), detail: `${Math.round(d.resiBua).toLocaleString()} sqm BUA · ${f.unitSize} sqm avg · SAR ${f.salePrice.toLocaleString()}/sqm` });
  if (d.hotelBua > 0) out.push({ kind: "hotel", label: "Hotel keys", value: String(d.keys), detail: `${Math.round(d.hotelBua).toLocaleString()} sqm BUA · ADR SAR ${f.adr.toLocaleString()} · ${f.occupancy}% stabilised` });
  if (d.officeBua > 0) out.push({ kind: "office", label: "Office NLA", value: `${Math.round(d.nla).toLocaleString()} sqm`, detail: `${Math.round(d.officeBua).toLocaleString()} sqm BUA · SAR ${f.rent.toLocaleString()}/sqm/yr` });
  return out;
}

export function slugify(name: string, existing: string[]) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
  let s = base;
  let i = 2;
  while (existing.includes(s)) s = `${base}-${i++}`;
  return s;
}

export function toProject(f: NewProjectForm, existingIds: string[]): Project {
  const d = derive(f);
  return {
    id: slugify(f.name, existingIds),
    name: f.name.trim(),
    tagline: f.description.trim().split(".")[0] || `${f.type} development`,
    location: f.district.trim() ? `${f.district.trim()}, ${f.city}` : f.city,
    city: f.city,
    type: f.type,
    status: "Concept",
    investmentPeriod: f.investmentPeriod,
    startYear: f.startYear,
    landArea: f.landArea,
    gfa: d.gfa,
    components: components(f),
    image: f.image,
    engine: "simplified",
    dataSource: "user",
    createdAt: new Date().toISOString(),
    description:
      f.description.trim() ||
      `${f.type} development on ${f.landArea.toLocaleString()} sqm of land in ${f.city}. Created in this session with the simplified illustrative model — not the Al Corniche workbook logic.`,
    financingStructure: `Land equity + cash equity SAR ${f.cashEquity}M · Debt at ${f.interestRate.toFixed(2)}% all-in · Exit cap ${f.exitCap.toFixed(2)}%`,
    baseAssumptions: buildAssumptions(f),
  };
}
