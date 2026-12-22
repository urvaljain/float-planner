import { useState } from "react";
import { calendarDaysBetween, firstPayday, formatCalendarDate } from "../../lib/float/dates";
import { dateAtWeek } from "../../lib/float/engine";
import { hasEditedEstimates } from "../../lib/float/plan-storage";
import { CITY_PRESETS } from "../../lib/float/presets";
import { CITY_IDS } from "../../lib/float/types";
import type { CityId, Plan } from "../../lib/float/types";
import { DateEdit, InlineEdit, NumberEdit } from "../ui/inline-edit";

const weekNames = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

export function Story({ plan, setCity, setSavings, setSalary, setFirstSalary }: {
  plan: Plan; setCity: (city: CityId) => void; setSavings: (n: number) => void;
  setSalary: (n: number) => void; setFirstSalary: (date: string) => void;
}) {
  const week = Math.floor(calendarDaysBetween(plan.moveDate, plan.firstSalaryDate) / 7) + 1;
  return (
    <p className="story">
      <span className="story-line">I am moving to {" "}
        <InlineEdit label="Edit city" value={CITY_PRESETS[plan.city].label}>
          {(close) => <CityMenu plan={plan} change={(city) => { setCity(city); close(); }} />}
        </InlineEdit>{" "}<span className="story-phrase">with <NumberEdit label="savings" amount={plan.savings} onChange={setSavings} /> saved.</span>
      </span>{" "}
      <span className="story-line">My salary is <span className="story-phrase"><NumberEdit label="salary" amount={plan.salary} onChange={setSalary} /> a month,</span> and my first salary{" "}
        <span className="story-phrase">arrives in <NumberEdit label="first salary week" amount={week} display={`week ${weekNames[week - 1] ?? week}`}
          min={1} max={52} money={false} onChange={(value) => setFirstSalary(dateAtWeek(plan.moveDate, value))} />.</span>
      </span>
    </p>
  );
}

function CityMenu({ plan, change }: { plan: Plan; change: (city: CityId) => void }) {
  const [pending, setPending] = useState<CityId | null>(null);
  return (
    <div className="city-menu">
      {pending ? <>
        <p className="small-note" role="alert">Switching to {CITY_PRESETS[pending].label} replaces your edited estimates. Your custom costs carry over.</p>
        <button ref={(node) => { node?.focus({ preventScroll: true }); }} className="button button-outline" type="button" onClick={() => setPending(null)}>Keep {CITY_PRESETS[plan.city].label}</button>
        <button className="button button-primary" type="button" onClick={() => change(pending)}>Switch to {CITY_PRESETS[pending].label}</button>
      </> : <>
        <p className="small-note">Choose a city to load its cost estimates.</p>
        {CITY_IDS.map((city) => <button className="city-option" key={city} type="button" aria-pressed={plan.city === city}
          onClick={() => { if (plan.city !== city && hasEditedEstimates(plan)) setPending(city); else change(city); }}>{CITY_PRESETS[city].label}</button>)}
      </>}
    </div>
  );
}

export function Schedule({ plan, onMove, onSalaryDate, onRentDay, onSlip }: {
  plan: Plan; onMove: (date: string) => void; onSalaryDate: (date: string) => void;
  onRentDay: (day: number) => void; onSlip: (slip: boolean) => void;
}) {
  return (
    <div className="schedule">
      <dl className="schedule-dates">
        <div><dt>Move date</dt><dd><DateEdit label="move date" date={plan.moveDate} display={formatCalendarDate(plan.moveDate)}
          onChange={onMove} note="Other plan dates move with this date. You can edit the first salary date separately." /></dd></div>
        <div><dt>{plan.salarySlip ? "First salary · delayed one week" : "First salary date"}</dt>
          <dd><DateEdit label={plan.salarySlip ? "scheduled first salary date" : "first salary date"} date={plan.firstSalaryDate}
            display={formatCalendarDate(firstPayday(plan))} min={plan.moveDate} onChange={onSalaryDate}
            note={plan.salarySlip ? "The plan adds one week to this scheduled date." : undefined} /></dd>
          {plan.salarySlip && <dd className="schedule-original">Scheduled {formatCalendarDate(plan.firstSalaryDate)}</dd>}
        </div>
        <div><dt>Rent due</dt><dd><NumberEdit label="rent due day" amount={plan.rentDueDay} display={`Day ${plan.rentDueDay}`}
          money={false} min={1} max={31} onChange={onRentDay} /></dd></div>
      </dl>
      <label className="slip-control">
        <input type="checkbox" checked={plan.salarySlip} onChange={(event) => onSlip(event.target.checked)} />
        <span>What if salary slips one week?</span>
      </label>
    </div>
  );
}
