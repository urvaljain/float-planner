import { resolvePlan } from "./engine";
import { savedPlanSchema } from "./plan-schema";
import { presetCosts } from "./presets";
import type { Plan } from "./types";

export const STORAGE_KEY = "float.plan";
export const SHARE_PREFIX = "#plan=";

export function serializePlan(plan: Plan): string {
  return JSON.stringify({ version: 1, plan });
}

export function parsePlan(snapshot: string): Plan | null {
  try {
    const parsed = savedPlanSchema.safeParse(JSON.parse(snapshot));
    return parsed.success ? resolvePlan(parsed.data.plan) : null;
  } catch {
    return null;
  }
}

export function shareFragment(plan: Plan): string {
  return SHARE_PREFIX + encodeURIComponent(serializePlan(plan));
}

export function planFromFragment(fragment: string): Plan | null {
  if (!fragment.startsWith(SHARE_PREFIX)) return null;
  try {
    return parsePlan(decodeURIComponent(fragment.slice(SHARE_PREFIX.length)));
  } catch {
    return null;
  }
}

export function hasEditedEstimates(plan: Plan): boolean {
  const originals = presetCosts(plan.city);
  const current = plan.costs.filter(({ kind }) => kind !== "custom");
  return current.length !== originals.length || originals.some((original) => {
    const line = current.find(({ id }) => id === original.id);
    if (!line || line.amount !== original.amount || line.label !== original.label || line.kind !== original.kind
        || line.schedule.cadence !== original.schedule.cadence) return true;
    return line.schedule.cadence !== "rent" && original.schedule.cadence !== "rent"
      && line.schedule.offsetDays !== original.schedule.offsetDays;
  });
}
