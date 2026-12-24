import { AL_CORNICHE_BASE } from "../engine/defaults";
import type { Assumptions } from "../engine/types";
import { ZERO_LEVERS, type Levers } from "../levers";
import type { DeepPartial } from "../levers";

export type ProjectType = "Mixed-use" | "Residential" | "Commercial" | "Hospitality";
export type ProjectStatus = "Feasibility" | "Under review" | "Approved" | "Pipeline" | "Concept" | "Archived";
export type DataSource = "workbook" | "illustrative" | "user";

export interface ProjectComponent {
  kind: "residential" | "hotel" | "office" | "retail" | "villas";
  label: string;
  value: string;
  detail: string;
}

export interface Project {
  id: string;
  name: string;
  nameAr?: string;
  tagline: string;
  location: string;
  city: string;
  type: ProjectType;
  status: ProjectStatus;
  investmentPeriod: number;
  startYear: number;
  landArea: number;
  gfa: number;
  components: ProjectComponent[];
  image: string;
  gallery?: string[];
  engine: "corniche" | "simplified";
  dataSource: DataSource;
  createdAt: string;
  description: string;
  financingStructure: string;
  baseAssumptions: Assumptions;
  publicFacts?: string;
  /** What a residential unit is called, e.g. apartment / villa */
  unitNoun?: { one: string; many: string };
}

export function unitWords(p: Pick<Project, "unitNoun">) {
  return p.unitNoun ?? { one: "unit", many: "residential units" };
}

export interface Scenario {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description: string;
  levers: Levers;
  overrides: DeepPartial<Assumptions>;
  isBase: boolean;
  createdAt: string;
  updatedAt: string;
  author: string;
  color: string;
  illustrativeExample?: boolean;
}

const IMG = "https://api.algharbiah.sa/wp-content/uploads/2024/09/";
export const BRAND_IMAGES = {
  hero: `${IMG}project_bg.jpg`,
  corniche: `${IMG}marq_2.jpg`,
  cornicheAlt: `${IMG}dev_2.jpg`,
  obhur: `${IMG}dev_3.jpg`,
  taif: `${IMG}thaif_banner.jpg`,
  kingdom: `${IMG}kingdom_pic_6.jpg`,
  interior: `${IMG}mar_1.jpg`,
  a: `${IMG}mar_2.jpg`,
  b: `${IMG}mar_3.jpg`,
  c: `${IMG}marq_1.jpg`,
  d: `${IMG}marq_3.jpg`,
  e: `${IMG}dev_4.jpg`,
  cnt1: `${IMG}cnt_1.jpg`,
  cnt2: `${IMG}cnt_2.jpg`,
  cnt3: `${IMG}cnt_3.jpg`,
  logo: "https://www.algharbiah.sa/images/logo.png",
  logoBlue: "https://www.algharbiah.sa/images/logo_blue.png",
};

export const SCENARIO_COLORS = ["#1f284b", "#dbb357", "#b4452c", "#6f9e98", "#6d7bc4", "#9a6b3f", "#3d8b74", "#8a5a9e"];

/** Residential-only template derived from the base structure (hotel & office switched off). */
function residentialTemplate(o: {
  landArea: number;
  landRate: number;
  gfa: number;
  resiCost: number;
  efficiency: number;
  unitSize: number;
  price: number;
  offPlanShare: number;
  constructionDuration: number;
  holdMonths: number;
  cashEquity: number;
}): Assumptions {
  const a = structuredClone(AL_CORNICHE_BASE);
  a.development = {
    ...a.development,
    landArea: o.landArea,
    landRate: o.landRate,
    gfa: o.gfa,
    hotelShare: 0,
    officeShare: 0,
    resiCost: o.resiCost,
    landscapingArea: o.landArea * 0.25,
    podiumArea: 0,
    basementArea: 0,
    surfaceArea: o.landArea * 0.12,
    constructionDuration: o.constructionDuration,
    operationsDuration: o.holdMonths,
    softPct: 0.04,
    dmfPct: 0.06,
    landscapingRate: 450,
  };
  a.residential = {
    ...a.residential,
    efficiency: o.efficiency,
    unitSize: o.unitSize,
    offPlanPrice: o.price,
    offPlanShare: o.offPlanShare,
    postDevPremium: 0.06,
  };
  a.hotel = { ...a.hotel, keys: 0 };
  a.office = { ...a.office, nla: 0 };
  a.financing = { ...a.financing, alGharbiahEquity: o.cashEquity, otherInvestorEquity: 0, exitCapRate: 0.08 };
  return a;
}

export const SEED_PROJECTS: Project[] = [
  {
    id: "al-corniche",
    name: "Al Corniche",
    nameAr: "مشروع الكورنيش",
    tagline: "Mixed-use waterfront destination",
    location: "Jeddah, Western Region",
    city: "Jeddah",
    type: "Mixed-use",
    status: "Under review",
    investmentPeriod: 7,
    startYear: 2027,
    landArea: 20300,
    gfa: 101500,
    components: [
      { kind: "residential", label: "Residential apartments", value: "403", detail: "85,260 sqm BUA · 72,471 sqm saleable · 180 sqm avg" },
      { kind: "hotel", label: "Hotel keys", value: "120", detail: "10,150 sqm BUA · ADR SAR 1,300 · 50→65% occupancy" },
      { kind: "office", label: "Office NLA", value: "5,236 sqm", detail: "6,090 sqm BUA · SAR 2,200/sqm/yr · 85→95% occupancy" },
    ],
    image: BRAND_IMAGES.corniche,
    gallery: [BRAND_IMAGES.corniche, BRAND_IMAGES.cornicheAlt, BRAND_IMAGES.interior, BRAND_IMAGES.a],
    engine: "corniche",
    dataSource: "workbook",
    createdAt: "2026-12-18T09:00:00.000Z",
    description:
      "A seven-year mixed-use development on 20,300 sqm of land: 403 apartments for sale (40% off-plan, 60% on completion), a 120-key hotel and office space for lease, with an exit of the income-producing assets at the end of 2033.",
    unitNoun: { one: "apartment", many: "apartments" },
    financingStructure: "Equity SAR 355.3M = SAR 255.3M land contributed in kind by the landowner + SAR 100M cash equity (Al Gharbiah SAR 65M, co-investor SAR 35M) paid to the landowner for the balance of the land · Bank debt at SAIBOR + 3.0% · 70% cash sweep",
    baseAssumptions: AL_CORNICHE_BASE,
  },
  {
    id: "obhur-gardens",
    name: "Obhur Gardens",
    nameAr: "حدائق أبحر",
    tagline: "Celebrate sociability, heritage and sustainability",
    location: "North Obhur, Jeddah",
    city: "Jeddah",
    type: "Residential",
    status: "Pipeline",
    investmentPeriod: 5,
    startYear: 2027,
    landArea: 179573,
    gfa: 140240,
    components: [
      { kind: "villas", label: "Residential units", value: "298", detail: "Villas & townhouses · ~400 sqm average (illustrative)" },
    ],
    image: BRAND_IMAGES.obhur,
    engine: "simplified",
    dataSource: "illustrative",
    createdAt: "2026-11-02T09:00:00.000Z",
    description:
      "Gated residential community. Land area and unit count are from algharbiah.sa; all financial figures are illustrative placeholders produced by the simplified model.",
    unitNoun: { one: "villa / townhouse", many: "villas & townhouses" },
    financingStructure: "Land equity + cash equity SAR 40M · Construction debt (illustrative)",
    publicFacts: "179,573 sqm total land area · 298 units (algharbiah.sa)",
    baseAssumptions: residentialTemplate({
      landArea: 179573,
      landRate: 1150,
      gfa: 140240, // 298 units × 400 sqm ÷ 85% efficiency
      resiCost: 3000,
      efficiency: 0.85,
      unitSize: 400,
      price: 8200,
      offPlanShare: 0.6,
      constructionDuration: 30,
      holdMonths: 18,
      cashEquity: 40_000_000,
    }),
  },
  {
    id: "aliyat-alkhaldiah",
    name: "Aliyat Alkhaldiah",
    nameAr: "عالية الخالدية",
    tagline: "A modern lifestyle in the heart of Taif",
    location: "Al Khalidiyah, Taif",
    city: "Taif",
    type: "Residential",
    status: "Concept",
    investmentPeriod: 5,
    startYear: 2027,
    landArea: 102862,
    gfa: 95000,
    components: [
      { kind: "villas", label: "Residential units", value: "204", detail: "Family villas · ~380 sqm average (illustrative)" },
    ],
    image: BRAND_IMAGES.taif,
    engine: "simplified",
    dataSource: "illustrative",
    createdAt: "2026-10-14T09:00:00.000Z",
    description:
      "Residential neighbourhood in Taif. Gross land area and unit count are from algharbiah.sa; all financial figures are illustrative placeholders produced by the simplified model.",
    unitNoun: { one: "villa", many: "villas" },
    financingStructure: "Land equity + cash equity SAR 20M · Construction debt (illustrative)",
    publicFacts: "102,862 sqm gross land area · 204 units (algharbiah.sa)",
    baseAssumptions: residentialTemplate({
      landArea: 102862,
      landRate: 750,
      gfa: 95000,
      resiCost: 2900,
      efficiency: 0.816, // 204 units × 380 sqm ÷ 95,000 sqm BUA
      unitSize: 380,
      price: 6900,
      offPlanShare: 0.5,
      constructionDuration: 30,
      holdMonths: 18,
      cashEquity: 20_000_000,
    }),
  },
];

const now = "2026-12-21T08:00:00.000Z";
const mk = (
  id: string,
  code: string,
  name: string,
  description: string,
  levers: Partial<Levers>,
  color: string,
  isBase = false,
): Scenario => ({
  id,
  projectId: "al-corniche",
  code,
  name,
  description,
  levers: { ...ZERO_LEVERS, ...levers },
  overrides: {},
  isBase,
  createdAt: now,
  updatedAt: now,
  author: "Financial Analyst",
  color,
  illustrativeExample: !isBase,
});

export const SEED_SCENARIOS: Scenario[] = [
  mk("corniche-a", "A", "Base Case", "Original assumptions from Al Corniche Project_20261218.xlsm. Locked as the reference case.", {}, SCENARIO_COLORS[0], true),
  mk("corniche-b", "B", "Higher Construction Costs", "All hard-cost rates +10% (buildings, parking, landscaping); soft costs and DMF follow.", { constructionCostPct: 10 }, SCENARIO_COLORS[1]),
  mk("corniche-c", "C", "Lower Residential Prices", "Apartment selling prices −10% across off-plan and completed-unit sales.", { resiPricePct: -10 }, SCENARIO_COLORS[2]),
  mk("corniche-d", "D", "Hotel Performance", "Hotel occupancy −10 pts in every operating year and ADR −5%.", { hotelOccupancyPts: -10, hotelAdrPct: -5 }, SCENARIO_COLORS[3]),
  mk("corniche-e", "E", "Financing Changes", "Borrowing rate +200 bps (SAIBOR shock: 8.50% → 10.50%).", { interestBps: 200 }, SCENARIO_COLORS[4]),
  {
    id: "obhur-base",
    projectId: "obhur-gardens",
    code: "A",
    name: "Base Case",
    description: "Illustrative base assumptions for the simplified residential model.",
    levers: { ...ZERO_LEVERS },
    overrides: {},
    isBase: true,
    createdAt: now,
    updatedAt: now,
    author: "Financial Analyst",
    color: SCENARIO_COLORS[0],
  },
  {
    id: "obhur-b",
    projectId: "obhur-gardens",
    code: "B",
    name: "Slower Absorption",
    description: "Prices −5% and a 6-month programme extension (illustrative).",
    levers: { ...ZERO_LEVERS, resiPricePct: -5, delayMonths: 6 },
    overrides: {},
    isBase: false,
    createdAt: now,
    updatedAt: now,
    author: "Investment Director",
    color: SCENARIO_COLORS[1],
    illustrativeExample: true,
  },
  {
    id: "aliyat-base",
    projectId: "aliyat-alkhaldiah",
    code: "A",
    name: "Base Case",
    description: "Illustrative base assumptions for the simplified residential model.",
    levers: { ...ZERO_LEVERS },
    overrides: {},
    isBase: true,
    createdAt: now,
    updatedAt: now,
    author: "Financial Analyst",
    color: SCENARIO_COLORS[0],
  },
];
