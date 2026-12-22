import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { calculatePlan, compareCities, resolvePlan, suggestLevers } from "./engine";
import { formatINR } from "./format";
import { CITY_PRESETS } from "./presets";
import { CITY_IDS } from "./types";
import type { Plan, PlanResult } from "./types";

const city = z.enum(CITY_IDS).describe("City slug: bengaluru, hyderabad, or pune.");
const rupees = z.number().int().nonnegative().max(100000000);
const date = z.iso.date().refine((value) => value >= "1900-01-01" && value <= "2199-12-31", "Date must be in 1900–2199.");
const cost = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(100),
  kind: z.enum(["rent", "deposit", "brokerage", "travel", "setup", "living", "custom"]),
  amount: rupees,
  schedule: z.union([
    z.object({ cadence: z.literal("rent") }),
    z.object({ cadence: z.enum(["once", "weekly"]), offsetDays: z.number().int().min(0).max(83) }),
  ]),
});

const scenario = {
  savings: rupees.describe("Cash available on move day, in whole INR."),
  salary: rupees.describe("Monthly take-home salary, in whole INR."),
  moveDate: date.optional().describe("Move date, YYYY-MM-DD. Defaults to the site's fixed demo date, 2027-01-01."),
  firstSalaryDate: date.optional().describe("Scheduled first salary date, YYYY-MM-DD. Use this or firstSalaryWeek."),
  firstSalaryWeek: z.number().int().min(1).max(52).optional().describe("Week from move day. Salary starts on its first day. Defaults to week 5 when no date is set."),
  floor: rupees.optional().describe("Safety floor in whole INR. Defaults to 10000."),
  rentDueDay: z.number().int().min(1).max(31).optional().describe("Day of month for rent after the move-in month. Defaults to day 1."),
  salarySlip: z.boolean().optional().describe("Move only the first salary seven days later."),
};

const commonSchema = z.object(scenario);
const planSchema = commonSchema.extend({
  city,
  costs: z.array(cost).max(100).optional().describe("Supply cost lines to replace the illustrative city estimates."),
});
const compareSchema = commonSchema.extend({ cityA: city, cityB: city });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function makePlan(input: z.infer<typeof planSchema>): Plan {
  const { firstSalaryDate, firstSalaryWeek, ...rest } = input;
  if (firstSalaryDate !== undefined && firstSalaryWeek !== undefined) {
    throw new RangeError("Supply firstSalaryDate or firstSalaryWeek, rather than both.");
  }
  return firstSalaryDate === undefined
    ? resolvePlan({ ...rest, firstSalaryWeek })
    : resolvePlan({ ...rest, firstSalaryDate });
}

function summary(plan: Plan, result: PlanResult) {
  return {
    plan,
    lowestPoint: result.lowestPoint,
    bufferNeeded: result.bufferNeeded,
    status: result.status,
    endDate: result.timeline.endDate,
    weeks: result.timeline.weeks.map(({ week, startDate, endDate, lowestBalance, closingBalance }) =>
      ({ week, startDate, endDate, lowestBalance, closingBalance })),
  };
}

function response(run: () => { data: Record<string, unknown>; text: string }) {
  try {
    const { data, text } = run();
    return {
      content: [{ type: "text" as const, text: `${text}\n\n${JSON.stringify(data)}` }],
      structuredContent: data,
    };
  } catch (error) {
    const text = error instanceof RangeError ? error.message : "Float could not calculate this plan.";
    return { isError: true, content: [{ type: "text" as const, text }] };
  }
}

export function createFloatMcp() {
  const server = new McpServer({ name: "float", version: "0.1.0" }, {
    instructions: "Float estimates a mover’s balance over 12 weeks. Amounts are whole Indian rupees. Use the quoted costs when available. City defaults are illustrative estimates for a room in a shared home.",
  });

  server.registerTool("calculate_plan", {
    description: "Calculate the lowest cash balance, buffer needed to maintain the floor, status, and all 12 weekly summaries. Example: Bengaluru with 60000 saved, 30000 monthly salary, and first salary in week five.",
    inputSchema: planSchema, annotations: readOnly,
  }, (input) => response(() => {
    const plan = makePlan(input);
    const result = calculatePlan(plan);
    return {
      data: summary(plan, result),
      text: `${result.status}. The lowest balance is ${formatINR(result.lowestPoint.balance)} on ${result.lowestPoint.date}. Buffer needed is ${formatINR(result.bufferNeeded)}.`,
    };
  }));

  server.registerTool("compare_cities", {
    description: "Compare two city estimates using the same savings, salary, schedule and floor. The signed deltas subtract city A from city B. Example: compare Bengaluru and Hyderabad with 60000 saved and 30000 monthly salary.",
    inputSchema: compareSchema, annotations: readOnly,
  }, ({ cityA, cityB, ...input }) => response(() => {
    const first = makePlan({ ...input, city: cityA });
    const second = makePlan({ ...input, city: cityB });
    const { resultA, resultB, bufferDelta, lowestBalanceDelta } = compareCities(first, second);
    const firstName = CITY_PRESETS[cityA].label;
    const secondName = CITY_PRESETS[cityB].label;
    const verdict = bufferDelta === 0
      ? `${firstName} and ${secondName} need the same buffer of ${formatINR(resultA.bufferNeeded)}.`
      : `${secondName} needs ${formatINR(Math.abs(bufferDelta))} ${bufferDelta > 0 ? "more" : "less"} buffer than ${firstName}.`;
    return { data: { cityA: summary(first, resultA), cityB: summary(second, resultB), bufferDelta, lowestBalanceDelta, verdict }, text: verdict };
  }));

  server.registerTool("suggest_levers", {
    description: "Show how lower rent, a split deposit, and deferred setup spending can change the lowest balance and required buffer. Each lever is calculated independently from the supplied plan. Example: test levers for the Bengaluru starter plan.",
    inputSchema: planSchema, annotations: readOnly,
  }, (input) => response(() => {
    const plan = makePlan(input);
    const levers = suggestLevers(plan);
    return {
      data: { plan, levers },
      text: levers.length ? levers.map((lever) => `${lever.label} can reduce the required buffer by ${formatINR(lever.bufferSaved)}.`).join("\n") : "This plan has no available changes from Float’s three levers.",
    };
  }));
  return server;
}
