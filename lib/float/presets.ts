import type { CityId, CostKind, CostLine, PlanInput } from "./types";

export interface CostEstimate {
  readonly low: number;
  readonly high: number;
  readonly amount: number;
}

type PresetCostKind = Exclude<CostKind, "custom">;

interface CityPreset {
  readonly label: string;
  readonly costs: Readonly<Record<PresetCostKind, CostEstimate>>;
}

/**
 * Illustrative planning ranges in whole rupees, one person renting a room in a
 * shared home. Values are scenario assumptions and are not survey data or quotes.
 * Deposit, brokerage, one-way travel, and starter household setup are paid at move-in.
 * Rent is monthly. First rent covers the move-in calendar month at the full amount.
 * Living costs are weekly and cover food and local travel. Utilities are assumed
 * included in the rent. Employer reimbursements are not assumed.
 */
export const CITY_PRESETS: Readonly<Record<CityId, CityPreset>> = {
  bengaluru: {
    label: "Bengaluru",
    costs: {
      rent: { low: 8000, high: 16000, amount: 12000 },
      deposit: { low: 16000, high: 48000, amount: 30000 },
      brokerage: { low: 0, high: 12000, amount: 6000 },
      travel: { low: 1500, high: 6500, amount: 3500 },
      setup: { low: 2500, high: 8500, amount: 5000 },
      living: { low: 1400, high: 2800, amount: 1900 },
    },
  },
  hyderabad: {
    label: "Hyderabad",
    costs: {
      rent: { low: 6500, high: 13000, amount: 9500 },
      deposit: { low: 10000, high: 30000, amount: 19000 },
      brokerage: { low: 0, high: 9500, amount: 4000 },
      travel: { low: 1500, high: 6000, amount: 3000 },
      setup: { low: 2500, high: 7500, amount: 4500 },
      living: { low: 1300, high: 2400, amount: 1700 },
    },
  },
  pune: {
    label: "Pune",
    costs: {
      rent: { low: 7000, high: 14500, amount: 10500 },
      deposit: { low: 14000, high: 38000, amount: 24000 },
      brokerage: { low: 0, high: 10500, amount: 4500 },
      travel: { low: 1500, high: 6500, amount: 3500 },
      setup: { low: 2500, high: 8000, amount: 4500 },
      living: { low: 1300, high: 2600, amount: 1800 },
    },
  },
};

const COST_LABELS: Readonly<Record<PresetCostKind, string>> = {
  rent: "Rent",
  deposit: "Rental deposit",
  brokerage: "Brokerage",
  travel: "Travel to the city",
  setup: "Household setup",
  living: "Food and local travel",
};

const COST_KINDS = ["rent", "deposit", "brokerage", "travel", "setup", "living"] as const;

// A fixed date keeps the starter and week-only MCP examples replayable.
export const DEFAULT_MOVE_DATE = "2027-01-01";
export const DEFAULT_FIRST_SALARY_WEEK = 5;
export const DEFAULT_FLOOR = 10000;

export const STARTER_INPUT = {
  city: "bengaluru",
  savings: 60000,
  salary: 30000,
  firstSalaryWeek: DEFAULT_FIRST_SALARY_WEEK,
} as const satisfies PlanInput;

export function presetCosts(city: CityId): readonly CostLine[] {
  return COST_KINDS.map((kind) => ({
    id: kind,
    label: COST_LABELS[kind],
    kind,
    amount: CITY_PRESETS[city].costs[kind].amount,
    schedule: kind === "rent"
      ? { cadence: "rent" }
      : { cadence: kind === "living" ? "weekly" : "once", offsetDays: 0 },
  }));
}
