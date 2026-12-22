import { describe, expect, it } from "vitest";
import { applyLever, buildTimeline, bufferNeeded, calculatePlan, compareCities, dateAtWeek, resolvePlan, suggestLevers } from "./engine";
import { STARTER_INPUT } from "./presets";
import type { CostLine, PlanInput } from "./types";

const EMPTY_PLAN = {
  city: "bengaluru",
  savings: 0,
  salary: 0,
  moveDate: "2027-01-01",
  firstSalaryWeek: 5,
  costs: [],
} as const satisfies PlanInput;

describe("the dated timeline", () => {
  it("arrives on the first day of week five and repeats on the monthly date", () => {
    const plan = resolvePlan({ ...EMPTY_PLAN, salary: 30000 });
    const timeline = buildTimeline(plan);

    expect(plan.firstSalaryDate).toBe("2027-01-29");
    expect(timeline.points.filter((point) => point.event?.kind === "salary").map((point) => point.date))
      .toEqual(["2027-01-29", "2027-02-28"]);
    expect(timeline.weeks[3]?.closingBalance).toBe(0);
    expect(timeline.weeks[4]?.closingBalance).toBe(30000);
  });

  it("slips just the first salary by seven days and keeps the later schedule", () => {
    const plan = resolvePlan({ ...EMPTY_PLAN, salary: 30000, salarySlip: true });
    const timeline = buildTimeline(plan);

    expect(timeline.points.filter((point) => point.event?.kind === "salary").map((point) => point.date))
      .toEqual(["2027-02-05", "2027-02-28"]);
    expect(timeline.weeks[4]?.closingBalance).toBe(0);
    expect(timeline.weeks[5]?.closingBalance).toBe(30000);
  });

  it("restores day 31 after February for both salary and rent", () => {
    const rent = { id: "rent", kind: "rent", label: "Rent", amount: 12000, schedule: { cadence: "rent" } } as const;
    const plan = resolvePlan({
      ...EMPTY_PLAN,
      moveDate: "2027-01-15",
      firstSalaryWeek: undefined,
      firstSalaryDate: "2027-01-31",
      salary: 30000,
      rentDueDay: 31,
      costs: [rent],
    });
    const timeline = buildTimeline(plan);

    expect(timeline.points.filter((point) => point.event?.kind === "salary").map((point) => point.date))
      .toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(timeline.points.filter((point) => point.event?.kind === "rent").map((point) => point.date))
      .toEqual(["2027-01-15", "2027-02-28", "2027-03-31"]);
  });

  it("posts debits before credits on the same date and preserves the low inside the week", () => {
    const deposit: CostLine = {
      id: "deposit", label: "Deposit", kind: "deposit", amount: 24000,
      schedule: { cadence: "once", offsetDays: 2 },
    };
    const result = calculatePlan(resolvePlan({
      ...EMPTY_PLAN,
      savings: 10000,
      salary: 30000,
      firstSalaryWeek: undefined,
      firstSalaryDate: "2027-01-03",
      costs: [deposit],
    }));

    expect(result.lowestPoint).toMatchObject({ date: "2027-01-03", balance: -14000, event: { kind: "deposit" } });
    expect(result.bufferNeeded).toBe(24000);
    expect(result.timeline.weeks[0]).toMatchObject({ openingBalance: 10000, closingBalance: 16000, lowestBalance: -14000 });
  });

  it("includes 84 calendar days and excludes costs and salary on the next day", () => {
    const plan = resolvePlan({
      ...EMPTY_PLAN,
      moveDate: "2028-02-28",
      firstSalaryWeek: 13,
      salary: 20000,
      costs: [
        { id: "weekly", label: "Groceries", kind: "custom", amount: 500, schedule: { cadence: "weekly", offsetDays: 6 } },
        { id: "later", label: "Travel", kind: "custom", amount: 400, schedule: { cadence: "once", offsetDays: 84 } },
      ],
    });
    const timeline = buildTimeline(plan);

    expect(timeline.weeks).toHaveLength(12);
    expect(timeline.endDate).toBe("2028-05-21");
    expect(timeline.points).toHaveLength(13);
    expect(timeline.points.at(-1)).toMatchObject({ date: "2028-05-21", balance: -6000 });
    expect(dateAtWeek("2028-02-28", 2)).toBe("2028-03-06");
  });
});

describe("verdicts", () => {
  it.each([
    { savings: 25000, floor: 10000, status: "Safe", buffer: 0 },
    { savings: 10000, floor: 10000, status: "Safe", buffer: 0 },
    { savings: 8000, floor: 10000, status: "Tight", buffer: 2000 },
    { savings: 0, floor: 10000, status: "Tight", buffer: 10000 },
    { savings: 0, floor: 0, status: "Safe", buffer: 0 },
  ])("uses the opening balance of ₹$savings with a floor of ₹$floor", ({ savings, floor, status, buffer }) => {
    const result = calculatePlan(resolvePlan({ ...EMPTY_PLAN, savings, floor }));

    expect(result.lowestPoint).toEqual({ date: "2027-01-01", balance: savings, event: null });
    expect(result.bufferNeeded).toBe(buffer);
    expect(result.status).toBe(status);
  });

  it("includes the starter move-in cliff and the week-five spend before first salary", () => {
    const plan = resolvePlan(STARTER_INPUT);
    const result = calculatePlan(plan);

    expect(result.timeline.weeks[0]?.closingBalance).toBe(1600);
    expect(result.lowestPoint).toMatchObject({ date: "2027-01-29", balance: -6000 });
    expect(result).toMatchObject({ bufferNeeded: 16000, status: "Short" });
  });

  it("uses the floor rather than zero as the buffer target", () => {
    expect(bufferNeeded(-2500, 0)).toBe(2500);
    expect(bufferNeeded(-2500, 10000)).toBe(12500);
    expect(bufferNeeded(12000, 10000)).toBe(0);
  });

  it("reports the second city minus the first with the same dates, salary, savings and floor", () => {
    const first = resolvePlan(STARTER_INPUT);
    const second = resolvePlan({ ...STARTER_INPUT, city: "hyderabad" });

    expect(compareCities(first, second)).toMatchObject({
      cityA: "bengaluru",
      cityB: "hyderabad",
      bufferDelta: -16000,
      lowestBalanceDelta: 17500,
    });
  });
});

describe("levers", () => {
  it("recomputes each suggested gain and preserves the original plan for undo", () => {
    const plan = resolvePlan(STARTER_INPUT);
    const original = structuredClone(plan);
    const baseline = calculatePlan(plan);
    const suggestions = suggestLevers(plan);

    expect(suggestions.map(({ id }) => id)).toEqual(["lower-rent", "split-deposit", "defer-setup"]);
    for (const { id, bufferSaved, lowestBalanceGain } of suggestions) {
      const updated = calculatePlan(applyLever(plan, id));
      expect(bufferSaved).toBe(baseline.bufferNeeded - updated.bufferNeeded);
      expect(lowestBalanceGain).toBe(updated.lowestPoint.balance - baseline.lowestPoint.balance);
      expect(lowestBalanceGain).toBeGreaterThan(0);
    }
    expect(plan).toEqual(original);
  });

  it("conserves odd-rupee deposits, pays the second part after slipped salary, and splits once", () => {
    const plan = resolvePlan({
      ...EMPTY_PLAN,
      salary: 30000,
      salarySlip: true,
      costs: [{ id: "deposit", label: "Deposit", kind: "deposit", amount: 21001, schedule: { cadence: "once", offsetDays: 0 } }],
    });
    const updated = applyLever(plan, "split-deposit");
    const deposits = buildTimeline(updated).points.flatMap(({ event }) => event?.kind === "deposit" ? [event] : []);

    expect(deposits).toMatchObject([
      { date: "2027-01-01", amount: -10501 },
      { date: "2027-02-06", amount: -10500 },
    ]);
    expect(applyLever(updated, "split-deposit")).toBe(updated);
  });

  it("previews the split deposit against the same twelve weeks as the applied result", () => {
    const plan = resolvePlan(STARTER_INPUT);
    const baseline = calculatePlan(plan);
    const preview = suggestLevers(plan).find(({ id }) => id === "split-deposit");
    const applied = calculatePlan(applyLever(plan, "split-deposit"));

    expect(preview).toMatchObject({ bufferSaved: 10400, lowestBalanceGain: 10400 });
    expect(preview?.description).toContain("₹15,000 on 1 Jan and ₹15,000 on 30 Jan");
    expect(applied.lowestPoint).toMatchObject({ balance: 4400, date: "2027-02-26" });
    expect(applied.bufferNeeded).toBe(baseline.bufferNeeded - (preview?.bufferSaved ?? 0));
  });

  it("leaves the setup and deposit dates intact when payday is outside the plan", () => {
    const plan = resolvePlan({ ...STARTER_INPUT, firstSalaryWeek: 13 });

    expect(suggestLevers(plan).map(({ id }) => id)).toEqual(["lower-rent"]);
    expect(applyLever(plan, "defer-setup")).toBe(plan);
    expect(applyLever(plan, "split-deposit")).toBe(plan);
  });
});

describe("input validation", () => {
  it("rejects an impossible date and salary before the move", () => {
    expect(() => resolvePlan({ ...EMPTY_PLAN, moveDate: "2027-02-29" })).toThrow("Invalid calendar date");
    expect(() => resolvePlan({ ...EMPTY_PLAN, firstSalaryWeek: undefined, firstSalaryDate: "2026-12-31" }))
      .toThrow("on or after the move date");
  });

  it("rejects fractional rupees and impossible rent due days", () => {
    expect(() => resolvePlan({ ...EMPTY_PLAN, salary: 15000.5 })).toThrow("whole number");
    expect(() => resolvePlan({ ...EMPTY_PLAN, rentDueDay: 32 })).toThrow("between 1 and 31");
  });
});
