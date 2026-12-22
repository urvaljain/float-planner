import { calendarDaysBetween, formatCalendarDate } from "../../lib/float/dates";
import { dateAtWeek } from "../../lib/float/engine";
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
      <span>I am moving to {" "}
        <InlineEdit label="Edit city" value={CITY_PRESETS[plan.city].label}>
          {(close) => <div className="city-menu">
            <p className="small-note">Choose a city to load its cost estimates.</p>
            {CITY_IDS.map((city) => <button className="city-option" key={city} type="button" aria-pressed={plan.city === city}
              onClick={() => { setCity(city); close(); }}>{CITY_PRESETS[city].label}</button>)}
          </div>}
        </InlineEdit>{" "}with <NumberEdit label="savings" amount={plan.savings} onChange={setSavings} /> saved.
      </span>{" "}
      <span>My salary is <NumberEdit label="salary" amount={plan.salary} onChange={setSalary} /> a month, and my first salary arrives in{" "}
        <NumberEdit label="first salary week" amount={week} display={`week ${weekNames[week - 1] ?? week}`}
          min={1} max={52} money={false} onChange={(value) => setFirstSalary(dateAtWeek(plan.moveDate, value))} />.
      </span>
    </p>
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
        <div><dt>First salary date</dt><dd><DateEdit label="first salary date" date={plan.firstSalaryDate} display={formatCalendarDate(plan.firstSalaryDate)}
          min={plan.moveDate} onChange={onSalaryDate} /></dd></div>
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
