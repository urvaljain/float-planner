import type { BalancePoint, CalendarDate, Timeline } from "./types";

export function chartBalances(timeline: Timeline) {
  const [opening, ...transactions] = timeline.points;
  const days = new Map<CalendarDate, { low: BalancePoint; close: BalancePoint }>();
  for (const point of transactions) {
    const day = days.get(point.date);
    days.set(point.date, { low: day && day.low.balance <= point.balance ? day.low : point, close: point });
  }
  const moveDay = days.get(opening.date)?.close ?? opening;
  // Keep each day's low and closing balance. The opening savings get their own
  // label, so a large deposit doesn't flatten the rest of the twelve weeks.
  const balances = Array.from(days.values()).flatMap(({ low, close }) => low === close ? [close] : [low, close]);
  if (!days.has(opening.date)) balances.unshift(opening);
  return { opening, moveDay, balances };
}

export function balanceScale(balances: readonly BalancePoint[]) {
  const min = Math.min(0, ...balances.map(({ balance }) => balance));
  const max = Math.max(0, ...balances.map(({ balance }) => balance));
  const target = Math.max(1, (max - min) / 4);
  const unit = 10 ** Math.floor(Math.log10(target));
  const multiple = [1, 2, 5, 10].reduce((best, candidate) =>
    Math.abs(candidate * unit - target) < Math.abs(best * unit - target) ? candidate : best);
  const step = multiple * unit;
  const low = Math.floor(min / step) * step;
  const high = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => low + index * step);
  return { low, high, ticks };
}
