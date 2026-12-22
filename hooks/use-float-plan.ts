import { useState } from "react";
import { addCalendarDays, calendarDaysBetween } from "../lib/float/dates";
import { applyLever, calculatePlan, resolvePlan, suggestLevers } from "../lib/float/engine";
import { presetCosts, STARTER_INPUT } from "../lib/float/presets";
import type { CityId, CostLine, LeverId, Plan } from "../lib/float/types";

const starter = resolvePlan(STARTER_INPUT);

interface PlannerState {
  plan: Plan;
  undo: { id: LeverId; costs: Plan["costs"] } | null;
}

export function useFloatPlan() {
  const [state, setState] = useState<PlannerState>({ plan: starter, undo: null });
  const { plan, undo } = state;

  function updateSchedule(fields: Partial<Pick<Plan, "salary" | "savings" | "floor" | "rentDueDay" | "firstSalaryDate" | "salarySlip">>) {
    setState((current) => ({ ...current, plan: { ...current.plan, ...fields } }));
  }

  function setMoveDate(moveDate: string) {
    setState((current) => {
      const difference = calendarDaysBetween(current.plan.moveDate, moveDate);
      const firstSalaryDate = addCalendarDays(current.plan.firstSalaryDate, difference);
      return { ...current, plan: { ...current.plan, moveDate, firstSalaryDate } };
    });
  }

  function setCity(city: CityId) {
    setState((current) => {
      if (city === current.plan.city) return current;
      const custom = current.plan.costs.filter((cost) => cost.kind === "custom");
      return { plan: { ...current.plan, city, costs: [...presetCosts(city), ...custom] }, undo: null };
    });
  }

  function editCosts(edit: (costs: Plan["costs"]) => readonly CostLine[]) {
    setState((current) => ({ plan: { ...current.plan, costs: edit(current.plan.costs) }, undo: null }));
  }

  function useLever(id: LeverId) {
    setState((current) => {
      const updated = applyLever(current.plan, id);
      if (updated === current.plan) return current;
      return { plan: updated, undo: { id, costs: current.plan.costs } };
    });
  }

  function undoLever() {
    setState((current) => current.undo
      ? { plan: { ...current.plan, costs: current.undo.costs }, undo: null }
      : current);
  }

  return {
    plan, undo, result: calculatePlan(plan), levers: suggestLevers(plan),
    updateSchedule, setMoveDate, setCity, editCosts, useLever, undoLever,
  };
}
