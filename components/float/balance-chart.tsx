import { useEffect, useId, useRef, useState } from "react";
import { calendarDaysBetween, formatCalendarDate } from "../../lib/float/dates";
import { formatINR } from "../../lib/float/format";
import type { PlanResult } from "../../lib/float/types";

function axisAmount(amount: number): string {
  if (Math.abs(amount) < 1000) return formatINR(amount);
  const negative = amount < 0 ? "−" : "";
  return `${negative}₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(Math.abs(amount) / 1000)}k`;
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

  const narrow = width < 580;
  const height = narrow ? 228 : 280;
  const left = narrow ? 47 : 62;
  const right = width - 14;
  const top = 18;
  const bottom = height - 35;
  const maxBalance = Math.max(floor, 0, ...timeline.points.map(({ balance }) => balance));
  const minBalance = Math.min(0, lowestPoint.balance);
  const range = Math.max(100, maxBalance - minBalance);
  const high = maxBalance + range * 0.09;
  const low = minBalance - range * 0.20;
  const days = calendarDaysBetween(timeline.startDate, timeline.endDate);
  const x = (date: string) => left + (calendarDaysBetween(timeline.startDate, date) / days) * (right - left);
  const y = (balance: number) => top + ((high - balance) / (high - low)) * (bottom - top);
  const path = timeline.points.map((point, index) => index === 0
    ? `M ${left} ${y(point.balance)}`
    : `H ${x(point.date)} V ${y(point.balance)}`).join(" ") + ` H ${right}`;
  const salaries = timeline.points.filter((point) => point.event?.kind === "salary");
  const lowX = x(lowestPoint.date);
  const lowY = y(lowestPoint.balance);
  const gapX = lowX > right - 24 ? lowX - 12 : lowX + 12;
  const hasGap = floor > lowestPoint.balance;
  const lowLabel = `Lowest ${formatINR(lowestPoint.balance)}`;
  const labelWidth = Math.max(102, lowLabel.length * 7 + 14);
  const labelX = Math.max(left, Math.min(right - labelWidth, lowX - labelWidth / 2));
  const labelY = Math.min(bottom - 22, lowY + 16);
  const yGuides = Array.from({ length: 3 }, (_, index) => (maxBalance / 3) * (index + 1))
    .filter((amount) => amount > range * 0.08 && Math.abs(y(amount) - y(floor)) > 12);
  const tickWeeks = narrow ? [0, 5, 11] : [0, 2, 4, 6, 8, 10];

  return (
    <figure className="chart-figure" aria-labelledby={`${id}-heading`}>
      <div className="chart-heading">
        <div>
          <h2 id={`${id}-heading`}>Your cash balance</h2>
          <p>{formatCalendarDate(timeline.startDate, "d MMM")}–{formatCalendarDate(timeline.endDate)}</p>
        </div>
        <ul className="chart-legend" aria-label="Chart legend">
          <li><span className="legend-line" />Balance</li>
          <li><span className="legend-line floor-line" />Safety floor</li>
          <li><span className="legend-salary" />Salary</li>
        </ul>
      </div>
      <div className="chart-plot" ref={figure}>
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img"
          aria-labelledby={`${id}-title ${id}-description`}>
          <title id={`${id}-title`}>Balance over twelve weeks</title>
          <desc id={`${id}-description`}>{`Starting savings ${formatINR(timeline.points[0].balance)}. Lowest balance ${formatINR(lowestPoint.balance)} on ${formatCalendarDate(lowestPoint.date)}. Safety floor ${formatINR(floor)}. ${salaries.map((point) => `Salary on ${formatCalendarDate(point.date)}`).join(". ")}. See Week by week for amounts and dates.`}</desc>
          <defs>
            <clipPath id={`${id}-reveal`}><rect className="chart-reveal" width={width} height={height} /></clipPath>
          </defs>
          {yGuides.map((amount) => <g key={amount}>
            <line className="chart-grid" x1={left} x2={right} y1={y(amount)} y2={y(amount)} />
            <text className="chart-tick" x={left - 8} y={y(amount)} textAnchor="end" dominantBaseline="middle">{axisAmount(amount)}</text>
          </g>)}
          <line className="chart-zero" x1={left} x2={right} y1={y(0)} y2={y(0)} />
          <text className="chart-tick" x={left - 8} y={y(0)} textAnchor="end" dominantBaseline="middle">₹0</text>
          {floor > 0 && <>
            <line className="chart-floor" x1={left} x2={right} y1={y(floor)} y2={y(floor)} />
            {y(0) - y(floor) > 16 && <text className="chart-tick" x={left - 8} y={y(floor)} textAnchor="end" dominantBaseline="middle">{axisAmount(floor)}</text>}
          </>}
          {tickWeeks.map((index) => {
            const date = timeline.weeks[index]?.startDate;
            return date && <text className="chart-tick" key={date} x={x(date)} y={height - 9}
              textAnchor={index === 0 ? "start" : index === 11 ? "end" : "middle"}>{formatCalendarDate(date, "d MMM")}</text>;
          })}
          <g clipPath={`url(#${id}-reveal)`}>
            <path className="chart-balance" d={path} />
            {salaries.map((point) => <circle className="chart-salary" key={point.event?.id} cx={x(point.date)} cy={y(point.balance)} r={5} />)}
            {hasGap && <path className="chart-gap" d={`M ${gapX - 3} ${y(floor)} h 6 M ${gapX} ${y(floor)} V ${lowY} m -3 0 h 6`} />}
            <circle className="chart-low" data-short={result.status === "Short"} cx={lowX} cy={lowY} r={5} />
            <rect className="chart-label" x={labelX} y={labelY} width={labelWidth} height={23} rx={5} />
            <text className="chart-annotation" x={labelX + labelWidth / 2} y={labelY + 15} textAnchor="middle">{lowLabel}</text>
          </g>
        </svg>
      </div>
    </figure>
  );
}
