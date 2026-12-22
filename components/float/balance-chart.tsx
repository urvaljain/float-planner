import { useEffect, useId, useRef, useState } from "react";
import { balanceScale, chartBalances } from "../../lib/float/chart";
import { calendarDaysBetween, formatCalendarDate } from "../../lib/float/dates";
import { formatINR } from "../../lib/float/format";
import type { BalancePoint, PlanResult } from "../../lib/float/types";

function axisAmount(amount: number): string {
  const magnitude = Math.abs(amount);
  if (magnitude < 1000) return formatINR(amount);
  const [unit, suffix] = (magnitude >= 1e7 ? [1e7, "Cr"] : magnitude >= 1e5 ? [1e5, "L"] : [1e3, "k"]) as [number, string];
  return `${amount < 0 ? "−" : ""}₹${magnitude / unit}${suffix}`;
}

function axisLabels(start: string, end: string, lowest: BalancePoint, salaries: BalancePoint[], x: (date: string) => number, left: number, right: number) {
  const events = new Map(salaries.map(({ date }) => [date, "Salary"]));
  events.set(lowest.date, events.has(lowest.date) ? "Low + salary" : "Low");
  const positions = [-Infinity, -Infinity];
  const labels = Array.from(events).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([date, label]) => {
    const marker = x(date);
    const center = Math.max(left + 19, Math.min(right - 19, marker));
    const lane = center - (positions[0] ?? -Infinity) < 66 ? 1 : 0;
    positions[lane] = center;
    return { date, label, marker, center, lane };
  });
  const endpoints = [start, end].flatMap((date) => {
    const marker = x(date);
    const center = date === start ? left + 14 : right - 14;
    return labels.some((tick) => Math.abs(tick.center - center) < 45) ? [] : [{ date, label: "", marker, center, lane: 0 }];
  });
  return [...labels, ...endpoints];
}

export function BalanceChart({ result, floor }: { result: PlanResult; floor: number }) {
  const figure = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(968);
  const id = useId();
  const { timeline, lowestPoint } = result;
  useEffect(() => {
    if (!figure.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);

  const { opening, moveDay, balances } = chartBalances(timeline);
  const { low, high, ticks } = balanceScale(balances);
  const narrow = width < 580;
  const left = narrow ? 45 : 58;
  const right = width - 14;
  const top = 18;
  const bottom = narrow ? 182 : 219;
  const days = calendarDaysBetween(timeline.startDate, timeline.endDate);
  const x = (date: string) => left + (calendarDaysBetween(timeline.startDate, date) / days) * (right - left);
  const y = (balance: number) => top + ((high - balance) / (high - low)) * (bottom - top);
  const startY = y(Math.max(low, Math.min(high, opening.balance)));
  const path = `M ${left} ${startY} ` + balances.map((point) => `H ${x(point.date)} V ${y(point.balance)}`).join(" ") + ` H ${right}`;
  const salaries = timeline.points.filter((point) => point.event?.kind === "salary");
  const lowX = x(lowestPoint.date);
  const lowY = y(lowestPoint.balance);
  const gapX = lowX > right - 24 ? lowX - 12 : lowX + 12;
  const hasGap = floor > lowestPoint.balance;
  const floorVisible = floor > 0 && floor <= high;
  const lowLabel = `Lowest ${formatINR(lowestPoint.balance)}`;
  const labelWidth = Math.max(102, lowLabel.length * 7 + 14);
  const labelX = Math.max(left, Math.min(right - labelWidth, lowX - labelWidth / 2));
  const labelY = lowY > bottom - 28 ? lowY - 33 : lowY + 9;
  const labels = axisLabels(timeline.startDate, timeline.endDate, lowestPoint, salaries, x, left, right);
  const height = bottom + (labels.some(({ lane }) => lane === 1) ? 72 : 43);
  const moveDelta = moveDay.balance - opening.balance;

  return (
    <figure className="chart-figure" aria-labelledby={`${id}-heading`}>
      <div className="chart-heading">
        <div>
          <h2 id={`${id}-heading`}>Your cash balance</h2>
          <p>{formatCalendarDate(timeline.startDate, "d MMM")}–{formatCalendarDate(timeline.endDate)}</p>
        </div>
        <ul className="chart-legend" aria-label="Chart legend">
          <li><span className="legend-line" />Balance</li>
          <li><span className="legend-line floor-line" />Safety floor{floor > high ? ` (${formatINR(floor)}, above scale)` : ""}</li>
          <li><span className="legend-salary" />Salary</li>
        </ul>
      </div>
      <dl className="chart-opening">
        <div><dt>Starting balance</dt><dd>{formatINR(opening.balance)}</dd></div>
        <div><dt>{moveDelta < 0 ? "Move-day drop" : "Move-day change"}</dt><dd data-negative={moveDelta < 0}>{moveDelta > 0 && "+"}{formatINR(moveDelta)}</dd></div>
        <div><dt>End of move day</dt><dd>{formatINR(moveDay.balance)}</dd></div>
      </dl>
      <div className="chart-plot" ref={figure}>
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img"
          aria-labelledby={`${id}-title ${id}-description`}>
          <title id={`${id}-title`}>Balance over twelve weeks</title>
          <desc id={`${id}-description`}>{`Starting balance ${formatINR(opening.balance)}. Move-day change ${formatINR(moveDelta)}, closing at ${formatINR(moveDay.balance)}. Lowest balance ${formatINR(lowestPoint.balance)} on ${formatCalendarDate(lowestPoint.date)}. Safety floor ${formatINR(floor)}. ${salaries.map((point) => `Salary on ${formatCalendarDate(point.date)}.`).join(" ")} See Week by week for amounts and dates.`}</desc>
          <defs><clipPath id={`${id}-reveal`}><rect className="chart-reveal" width={width} height={height} /></clipPath></defs>
          {ticks.map((amount) => <g key={amount}>
            <line className={amount === 0 ? "chart-zero" : amount === floor ? "chart-floor" : "chart-grid"}
              x1={left} x2={right} y1={y(amount)} y2={y(amount)} />
            <text className="chart-tick" x={left - 7} y={y(amount)} textAnchor="end" dominantBaseline="middle">{axisAmount(amount)}</text>
          </g>)}
          {floorVisible && !ticks.includes(floor) && <line className="chart-floor" x1={left} x2={right} y1={y(floor)} y2={y(floor)} />}
          {labels.map(({ date, label, marker, center, lane }) => <g key={date}>
            <line className="chart-axis-mark" x1={marker} x2={marker} y1={bottom + 4} y2={bottom + 9} />
            <text className="chart-tick" x={center} y={bottom + 22 + lane * 29} textAnchor="middle">{formatCalendarDate(date, "d MMM")}</text>
            {label && <text className="chart-axis-label" x={center} y={bottom + 34 + lane * 29} textAnchor="middle">{label}</text>}
          </g>)}
          <g clipPath={`url(#${id}-reveal)`}>
            <path className="chart-balance" d={path} />
            {opening.balance > high && <path className="chart-opening-arrow" d={`M ${left - 4} ${top + 5} l 4 -5 l 4 5`} />}
            {salaries.map((point) => <circle className="chart-salary" key={point.event?.id} cx={x(point.date)} cy={y(point.balance)} r={5} />)}
            {hasGap && <path className="chart-gap" d={`M ${gapX - 3} ${y(Math.min(floor, high))} h 6 M ${gapX} ${y(Math.min(floor, high))} V ${lowY} m -3 0 h 6`} />}
            <circle className="chart-low" data-short={result.status === "Short"} cx={lowX} cy={lowY} r={5} />
            <rect className="chart-label" x={labelX} y={labelY} width={labelWidth} height={23} rx={5} />
            <text className="chart-annotation" x={labelX + labelWidth / 2} y={labelY + 15} textAnchor="middle">{lowLabel}</text>
          </g>
        </svg>
      </div>
    </figure>
  );
}
