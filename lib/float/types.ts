export const CITY_IDS = ["bengaluru", "hyderabad", "pune"] as const;
export const PLAN_WEEKS = 12;

export type CityId = (typeof CITY_IDS)[number];

/** A validated Gregorian date in YYYY-MM-DD format. */
export type CalendarDate = string;

export type CostKind =
  | "rent"
  | "deposit"
  | "brokerage"
  | "travel"
  | "setup"
  | "living"
  | "custom";

export type CostSchedule =
  | { readonly cadence: "once" | "weekly"; readonly offsetDays: number }
  | { readonly cadence: "rent" };

export interface CostLine {
  readonly id: string;
  readonly label: string;
  readonly kind: CostKind;
  readonly amount: number;
  readonly schedule: CostSchedule;
}

type FirstSalaryInput =
  | { firstSalaryDate: CalendarDate; firstSalaryWeek?: never }
  | { firstSalaryDate?: never; firstSalaryWeek?: number };

export type PlanInput = FirstSalaryInput & {
  city: CityId;
  savings: number;
  salary: number;
  moveDate?: CalendarDate;
  rentDueDay?: number;
  floor?: number;
  salarySlip?: boolean;
  costs?: readonly CostLine[];
};

export interface Plan {
  readonly city: CityId;
  readonly savings: number;
  readonly salary: number;
  readonly moveDate: CalendarDate;
  readonly firstSalaryDate: CalendarDate;
  readonly rentDueDay: number;
  readonly floor: number;
  readonly salarySlip: boolean;
  readonly costs: readonly CostLine[];
}

export interface CashEvent {
  readonly id: string;
  readonly label: string;
  readonly kind: CostKind | "salary";
  readonly date: CalendarDate;
  /** Income is positive and costs are negative. */
  readonly amount: number;
}

export interface BalancePoint {
  readonly date: CalendarDate;
  readonly balance: number;
  readonly event: CashEvent | null;
}

export interface WeekSummary {
  readonly week: number;
  readonly startDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly openingBalance: number;
  readonly closingBalance: number;
  readonly lowestBalance: number;
  readonly events: readonly CashEvent[];
}

export interface Timeline {
  readonly startDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly points: readonly [BalancePoint, ...BalancePoint[]];
  readonly weeks: readonly WeekSummary[];
}

export type PlanStatus = "Safe" | "Tight" | "Short";

export interface PlanResult {
  readonly timeline: Timeline;
  readonly lowestPoint: BalancePoint;
  readonly bufferNeeded: number;
  readonly status: PlanStatus;
}

export const LEVER_IDS = ["lower-rent", "split-deposit", "defer-setup"] as const;
export type LeverId = (typeof LEVER_IDS)[number];

export interface LeverSuggestion {
  readonly id: LeverId;
  readonly label: string;
  readonly description: string;
  readonly bufferSaved: number;
  readonly lowestBalanceGain: number;
}
