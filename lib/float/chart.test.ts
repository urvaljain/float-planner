import { expect, it } from "vitest";
import { balanceScale, chartBalances } from "./chart";
import { buildTimeline, resolvePlan } from "./engine";
import { STARTER_INPUT } from "./presets";

it("separates opening savings from the plotted move-day balances and uses round ticks", () => {
  const { opening, moveDay, balances } = chartBalances(buildTimeline(resolvePlan(STARTER_INPUT)));

  expect(opening.balance).toBe(60000);
  expect(moveDay.balance).toBe(1600);
  expect(balances[0]?.balance).toBe(1600);
  expect(balanceScale(balances)).toEqual({ low: -10000, high: 40000, ticks: [-10000, 0, 10000, 20000, 30000, 40000] });
});
