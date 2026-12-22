"use client";

import { useFloatPlan } from "../../hooks/use-float-plan";
import { firstPayday, formatCalendarDate } from "../../lib/float/dates";
import { formatINR } from "../../lib/float/format";
import { NumberEdit } from "../ui/inline-edit";
import { BalanceChart } from "./balance-chart";
import { CostChapter, LeverChapter, WeekChapter } from "./chapters";
import { Schedule, Story } from "./story";

export function Planner() {
  const planner = useFloatPlan();
  const { plan, result, updateSchedule } = planner;
  const low = result.lowestPoint;
  const lowDate = formatCalendarDate(low.date, "d MMM");
  const onPayday = low.date === firstPayday(plan) && plan.salary > 0 && low.event?.kind !== "salary";

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <h1 id="hero-title">Know your lowest point<br className="hero-break" /> before you move.</h1>
        <Story plan={plan} setCity={planner.setCity} setSavings={(savings) => updateSchedule({ savings })}
          setSalary={(salary) => updateSchedule({ salary })} setFirstSalary={(firstSalaryDate) => updateSchedule({ firstSalaryDate })} />
        <div className="verdict" role="status" aria-atomic="true">
          <div className="verdict-heading"><span>Buffer needed</span><span className="status-pill" data-status={result.status.toLowerCase()}>{result.status}</span></div>
          <p className="verdict-amount" data-testid="buffer">{formatINR(result.bufferNeeded)}</p>
          <p className="verdict-explanation">{onPayday
            ? <>Your balance reaches <strong>{formatINR(low.balance)}</strong> on <strong>{lowDate}</strong>, before your first salary lands.</>
            : <>Your lowest balance is <strong>{formatINR(low.balance)}</strong> on <strong>{lowDate}</strong>.</>}</p>
        </div>
        <p className="floor-setting">Safety floor <NumberEdit label="safety floor" amount={plan.floor} onChange={(floor) => updateSchedule({ floor })} /></p>
      </section>
      <div className="wide-column">
        <BalanceChart result={result} floor={plan.floor} />
        <Schedule plan={plan} onMove={planner.setMoveDate} onSalaryDate={(firstSalaryDate) => updateSchedule({ firstSalaryDate })}
          onRentDay={(rentDueDay) => updateSchedule({ rentDueDay })} onSlip={(salarySlip) => updateSchedule({ salarySlip })} />
      </div>
      <div className="reading-column">
        <CostChapter plan={plan} edit={planner.editCosts} />
        <LeverChapter suggestions={planner.levers} applied={planner.undo?.id ?? null} apply={planner.useLever} undo={planner.undoLever} />
        <WeekChapter timeline={result.timeline} />
      </div>
      <footer className="site-footer"><span className="footer-brand">Float</span><a href="#planner">Back to plan ↑</a></footer>
    </>
  );
}
