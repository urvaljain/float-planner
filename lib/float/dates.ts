import { UTCDate } from "@date-fns/utc";
import { addDays, addMonths, differenceInCalendarDays, format, getDaysInMonth, setDate } from "date-fns";
import type { CalendarDate, Plan } from "./types";

function parseCalendarDate(value: CalendarDate): UTCDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`Expected a date in YYYY-MM-DD format: ${value}`);
  }

  const date = new UTCDate(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return date;
}

export function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  return addDays(parseCalendarDate(date), days).toISOString().slice(0, 10);
}

export function calendarDaysBetween(earlier: CalendarDate, later: CalendarDate): number {
  return differenceInCalendarDays(parseCalendarDate(later), parseCalendarDate(earlier));
}

export function firstPayday(plan: Plan): CalendarDate {
  return plan.salarySlip ? addCalendarDays(plan.firstSalaryDate, 7) : plan.firstSalaryDate;
}

/** Clamp to the target month independently so a short month never shifts the series. */
export function dateInMonth(
  anchor: CalendarDate,
  monthOffset: number,
  dueDay: number,
): CalendarDate {
  const month = addMonths(parseCalendarDate(anchor), monthOffset);
  return setDate(month, Math.min(dueDay, getDaysInMonth(month))).toISOString().slice(0, 10);
}

export function formatCalendarDate(date: CalendarDate, pattern = "d MMM yyyy"): string {
  return format(parseCalendarDate(date), pattern);
}
