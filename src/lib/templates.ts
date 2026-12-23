import { ZERO_LEVERS, type Levers } from "./levers";

export interface ScenarioTemplate {
  id: string;
  name: string;
  description: string;
  levers: Levers;
  tone: "down" | "up" | "mixed";
}

const L = (p: Partial<Levers>): Levers => ({ ...ZERO_LEVERS, ...p });

export const SCENARIO_TEMPLATES: ScenarioTemplate[] = [
  { id: "cost10", name: "Higher construction costs", description: "Hard-cost rates +10%", levers: L({ constructionCostPct: 10 }), tone: "down" },
  { id: "price10", name: "Lower residential prices", description: "Selling prices −10%", levers: L({ resiPricePct: -10 }), tone: "down" },
  { id: "hotel", name: "Hotel underperformance", description: "Occupancy −10 pts, ADR −5%", levers: L({ hotelOccupancyPts: -10, hotelAdrPct: -5 }), tone: "down" },
  { id: "rate200", name: "Higher interest rates", description: "Borrowing rate +200 bps", levers: L({ interestBps: 200 }), tone: "down" },
  { id: "delay6", name: "Construction delay", description: "Programme +6 months", levers: L({ delayMonths: 6 }), tone: "down" },
  { id: "exit50", name: "Softer exit market", description: "Exit cap rate +50 bps", levers: L({ exitCapBps: 50 }), tone: "down" },
  { id: "upside", name: "Upside case", description: "Prices +5%, ADR +5%, costs −5%", levers: L({ resiPricePct: 5, hotelAdrPct: 5, constructionCostPct: -5 }), tone: "up" },
  { id: "stress", name: "Combined stress", description: "Costs +10%, prices −10%, +100 bps, +6 mo", levers: L({ constructionCostPct: 10, resiPricePct: -10, interestBps: 100, delayMonths: 6 }), tone: "mixed" },
];
