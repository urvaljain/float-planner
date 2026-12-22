import { addCalendarDays, calendarDaysBetween, dateInMonth, firstPayday } from "./dates";
import { leverChange } from "./levers";
import { DEFAULT_FIRST_SALARY_WEEK, DEFAULT_FLOOR, DEFAULT_MOVE_DATE, presetCosts } from "./presets";
import { LEVER_IDS, PLAN_WEEKS } from "./types";
import type { BalancePoint, CashEvent, LeverId, LeverSuggestion, Plan, PlanInput, PlanResult, Timeline } from "./types";

const DAYS_PER_WEEK = 7;

function nonnegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a nonnegative whole number.`);
  }
}

export function resolvePlan(input: PlanInput): Plan {
  const moveDate = input.moveDate ?? DEFAULT_MOVE_DATE;
  const firstSalaryWeek = input.firstSalaryWeek ?? DEFAULT_FIRST_SALARY_WEEK;
  const firstSalaryDate = input.firstSalaryDate ?? dateAtWeek(moveDate, firstSalaryWeek);
  const rentDueDay = input.rentDueDay ?? 1;
  const floor = input.floor ?? DEFAULT_FLOOR;
  const costs = input.costs ?? presetCosts(input.city);

  if (calendarDaysBetween(moveDate, firstSalaryDate) < 0) {
    throw new RangeError("First salary must arrive on or after the move date.");
  }
  if (!Number.isInteger(rentDueDay) || rentDueDay < 1 || rentDueDay > 31) {
    throw new RangeError("Rent due day must be between 1 and 31.");
  }
  nonnegativeInteger(input.savings, "Savings");
  nonnegativeInteger(input.salary, "Salary");
  nonnegativeInteger(floor, "Safety floor");

  const costIds = new Set<string>();
  for (const cost of costs) {
    if (!cost.id || costIds.has(cost.id)) throw new RangeError("Cost IDs must be unique and nonempty.");
    if (!cost.label.trim()) throw new RangeError("Cost labels must be nonempty.");
    costIds.add(cost.id);
    nonnegativeInteger(cost.amount, cost.label);
    if (cost.schedule.cadence !== "rent") {
      nonnegativeInteger(cost.schedule.offsetDays, `${cost.label} offset`);
    }
  }

  return {
    city: input.city,
    savings: input.savings,
    salary: input.salary,
    moveDate,
    firstSalaryDate,
    rentDueDay,
    floor,
    salarySlip: input.salarySlip ?? false,
    costs,
  };
}

export function dateAtWeek(moveDate: Plan["moveDate"], week: number): Plan["moveDate"] {
  if (!Number.isSafeInteger(week) || week < 1) {
    throw new RangeError("First salary week must be a positive whole number.");
  }
  return addCalendarDays(moveDate, (week - 1) * DAYS_PER_WEEK);
}

function buildEvents(plan: Plan, endDate: Timeline["endDate"]): CashEvent[] {
  const events: CashEvent[] = [];
  for (const { id, label, kind, amount, schedule } of plan.costs) {
    if (amount === 0) continue;
    if (schedule.cadence === "rent") {
      // The first payment covers the move-in calendar month. Later months use the due day.
      events.push({ id: `${id}:${plan.moveDate}`, label, kind, date: plan.moveDate, amount: -amount });
      for (let month = 1; ; month += 1) {
        const date = dateInMonth(plan.moveDate, month, plan.rentDueDay);
        if (date > endDate) break;
        events.push({ id: `${id}:${date}`, label, kind, date, amount: -amount });
      }
    } else {
      const interval = schedule.cadence === "weekly" ? DAYS_PER_WEEK : PLAN_WEEKS * DAYS_PER_WEEK;
      for (let offset = schedule.offsetDays; offset < PLAN_WEEKS * DAYS_PER_WEEK; offset += interval) {
        const date = addCalendarDays(plan.moveDate, offset);
        events.push({ id: `${id}:${date}`, label, kind, date, amount: -amount });
      }
    }
  }

  if (plan.salary > 0) {
    const salaryDay = Number(plan.firstSalaryDate.slice(-2));
    const firstArrival = firstPayday(plan);
    if (firstArrival <= endDate) {
      events.push({ id: "salary:0", label: "First salary", kind: "salary", date: firstArrival, amount: plan.salary });
    }
    for (let month = 1; ; month += 1) {
      const date = dateInMonth(plan.firstSalaryDate, month, salaryDay);
      if (date > endDate) break;
      events.push({ id: `salary:${month}`, label: "Salary", kind: "salary", date, amount: plan.salary });
    }
  }

  // The scenario assumes debits settle before income when only the day is known.
  return events.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return Number(a.amount > 0) - Number(b.amount > 0);
  });
}

function checkedRupees(amount: number): number {
  if (!Number.isSafeInteger(amount)) throw new RangeError("Plan arithmetic exceeds whole-rupee precision.");
  return amount;
}

export function buildTimeline(plan: Plan): Timeline {
  const endDate = addCalendarDays(plan.moveDate, PLAN_WEEKS * DAYS_PER_WEEK - 1);
  const events = buildEvents(plan, endDate);
  const openingPoint: BalancePoint = { date: plan.moveDate, balance: plan.savings, event: null };
  const points: [BalancePoint, ...BalancePoint[]] = [openingPoint];
  let balance = plan.savings;
  let nextEvent = 0;

  const weeks = Array.from({ length: PLAN_WEEKS }, (_, index) => {
    const startDate = addCalendarDays(plan.moveDate, index * DAYS_PER_WEEK);
    const weekEndDate = addCalendarDays(startDate, DAYS_PER_WEEK - 1);
    const openingBalance = balance;
    const weekEvents: CashEvent[] = [];
    let lowestBalance = openingBalance;

    let event = events[nextEvent];
    while (event && event.date <= weekEndDate) {
      balance = checkedRupees(balance + event.amount);
      points.push({ date: event.date, balance, event });
      weekEvents.push(event);
      lowestBalance = Math.min(lowestBalance, balance);
      nextEvent += 1;
      event = events[nextEvent];
    }

    return {
      week: index + 1,
      startDate,
      endDate: weekEndDate,
      openingBalance,
      closingBalance: balance,
      lowestBalance,
      events: weekEvents,
    };
  });
  return { startDate: plan.moveDate, endDate, points, weeks };
}

export function lowestPoint(timeline: Timeline): BalancePoint {
  return timeline.points.reduce((lowest, point) => point.balance < lowest.balance ? point : lowest);
}

export function bufferNeeded(lowestBalance: number, floor: number): number {
  return checkedRupees(Math.max(0, floor - lowestBalance));
}

export function calculatePlan(plan: Plan): PlanResult {
  const timeline = buildTimeline(plan);
  const low = lowestPoint(timeline);
  return {
    timeline,
    lowestPoint: low,
    bufferNeeded: bufferNeeded(low.balance, plan.floor),
    status: low.balance < 0 ? "Short" : low.balance < plan.floor ? "Tight" : "Safe",
  };
}

export function applyLever(plan: Plan, id: LeverId): Plan {
  return leverChange(plan, id)?.plan ?? plan;
}

export function suggestLevers(plan: Plan): LeverSuggestion[] {
  const baseline = calculatePlan(plan);
  return LEVER_IDS.flatMap((id) => {
    const change = leverChange(plan, id);
    if (!change) return [];

    const result = calculatePlan(change.plan);
    return [{
      id,
      label: change.label,
      description: change.description,
      bufferSaved: baseline.bufferNeeded - result.bufferNeeded,
      lowestBalanceGain: checkedRupees(result.lowestPoint.balance - baseline.lowestPoint.balance),
    }];
  });
}

export function compareCities(planA: Plan, planB: Plan) {
  const resultA = calculatePlan(planA);
  const resultB = calculatePlan(planB);
  return {
    cityA: planA.city,
    cityB: planB.city,
    resultA,
    resultB,
    bufferDelta: resultB.bufferNeeded - resultA.bufferNeeded,
    lowestBalanceDelta: checkedRupees(resultB.lowestPoint.balance - resultA.lowestPoint.balance),
  };
}
