import { z } from "zod";
import { CITY_IDS } from "./types";

export const citySchema = z.enum(CITY_IDS);
export const rupeesSchema = z.number().int().nonnegative().max(100000000);
export const costSchema = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(100),
  kind: z.enum(["rent", "deposit", "brokerage", "travel", "setup", "living", "custom"]),
  amount: rupeesSchema,
  schedule: z.union([
    z.object({ cadence: z.literal("rent") }),
    z.object({ cadence: z.enum(["once", "weekly"]), offsetDays: z.number().int().min(0).max(83) }),
  ]),
});

export const savedPlanSchema = z.object({
  version: z.literal(1),
  plan: z.object({
    city: citySchema,
    savings: rupeesSchema,
    salary: rupeesSchema,
    moveDate: z.iso.date(),
    firstSalaryDate: z.iso.date(),
    rentDueDay: z.number().int().min(1).max(31),
    floor: rupeesSchema,
    salarySlip: z.boolean(),
    costs: z.array(costSchema),
  }),
});
