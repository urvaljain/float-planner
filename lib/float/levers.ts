import { addCalendarDays, calendarDaysBetween, firstPayday, formatCalendarDate } from "./dates";
import { formatINR } from "./format";
import { CITY_PRESETS } from "./presets";
import { PLAN_WEEKS } from "./types";
import type { CostLine, LeverId, Plan } from "./types";

function replaceCost(plan: Plan, id: string, replacement: CostLine): Plan {
  return { ...plan, costs: plan.costs.map((cost) => cost.id === id ? replacement : cost) };
}

export function leverChange(plan: Plan, id: LeverId) {
  if (id === "lower-rent") {
    const rent = plan.costs.find((cost) => cost.kind === "rent" && cost.schedule.cadence === "rent");
    const amount = CITY_PRESETS[plan.city].costs.rent.low;
    if (!rent || rent.amount <= amount) return null;
    return {
      plan: replaceCost(plan, rent.id, { ...rent, amount }),
      label: "Find a lower rent",
      description: `Try a room at ${formatINR(amount)} per month, the low end of the estimate.`,
    };
  }

  const nextDay = addCalendarDays(firstPayday(plan), 1);
  const offsetDays = calendarDaysBetween(plan.moveDate, nextDay);
  if (offsetDays >= PLAN_WEEKS * 7 || plan.salary === 0) return null;
  const schedule = { cadence: "once", offsetDays } as const;

  if (id === "split-deposit") {
    const deposit = plan.costs.find((cost) => cost.kind === "deposit");
    if (!deposit || deposit.schedule.cadence !== "once" || deposit.amount < 2
        || deposit.schedule.offsetDays >= offsetDays) return null;
    const remainderId = `${deposit.id}-second-payment`;
    if (plan.costs.some((cost) => cost.id === remainderId)) return null;

    const remainder = Math.floor(deposit.amount / 2);
    const firstAmount = deposit.amount - remainder;
    const firstDate = addCalendarDays(plan.moveDate, deposit.schedule.offsetDays);
    const firstPayment = replaceCost(plan, deposit.id, { ...deposit, amount: firstAmount });
    const balance: CostLine = {
      ...deposit,
      id: remainderId,
      label: `${deposit.label} (second payment)`,
      amount: remainder,
      schedule,
    };
    return {
      plan: { ...firstPayment, costs: [...firstPayment.costs, balance] },
      label: "Split the deposit",
      description: `If your landlord agrees, pay ${formatINR(firstAmount)} on ${formatCalendarDate(firstDate, "d MMM")} and ${formatINR(remainder)} on ${formatCalendarDate(nextDay, "d MMM")}, the day after the first salary in this scenario. Changing payday leaves those payments scheduled on the same dates.`,
    };
  }

  const setup = plan.costs.find((cost) => cost.kind === "setup" && cost.schedule.cadence === "once");
  if (!setup || setup.schedule.cadence !== "once" || setup.amount === 0
      || setup.schedule.offsetDays >= offsetDays) return null;

  return {
    plan: replaceCost(plan, setup.id, { ...setup, schedule }),
    label: "Wait on household setup",
    description: "If you can wait, move this setup spend to the day after your first salary.",
  };
}
