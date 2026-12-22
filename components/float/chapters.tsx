import { useId, useState } from "react";
import type { FormEvent } from "react";
import { addCalendarDays, calendarDaysBetween, formatCalendarDate } from "../../lib/float/dates";
import { formatINR } from "../../lib/float/format";
import { CITY_PRESETS } from "../../lib/float/presets";
import type { CostLine, LeverId, LeverSuggestion, Plan, Timeline } from "../../lib/float/types";
import { NumberEdit } from "../ui/inline-edit";

const leverCopy = {
  "lower-rent": "Find a lower rent",
  "split-deposit": "Split the deposit",
  "defer-setup": "Wait on household setup",
} as const;

export function CostChapter({ plan, edit }: {
  plan: Plan; edit: (change: (costs: Plan["costs"]) => Plan["costs"]) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <section className="chapter" id="costs" aria-labelledby="costs-title">
      <h2 id="costs-title">Where the money goes</h2>
      <p className="chapter-intro">{CITY_PRESETS[plan.city].label} estimates assume one person renting a room in a shared home. Replace any amount with your own quote.</p>
      <ul className="chapter-list">
        {plan.costs.map((cost) => {
          const estimate = cost.kind !== "custom" && cost.id === cost.kind ? CITY_PRESETS[plan.city].costs[cost.kind] : null;
          const cadence = cost.schedule.cadence;
          const date = cadence === "rent" ? plan.moveDate : addCalendarDays(plan.moveDate, cost.schedule.offsetDays);
          const timing = cadence === "rent" ? "Monthly" : cadence === "weekly" ? "Weekly" : formatCalendarDate(date, "d MMM");
          return <li className="cost-row" key={cost.id}>
            <div><h3>{cost.label}</h3><p>{timing}{estimate && <> · Est. {formatINR(estimate.low)}–{formatINR(estimate.high)}</>}</p></div>
            <div className="cost-actions">
              <NumberEdit label={cost.label} amount={cost.amount} onChange={(amount) => edit((costs) => costs.map((line) => line.id === cost.id ? { ...line, amount } : line))} />
              {cost.kind === "custom" && <button className="text-button small-note" type="button" aria-label={`Remove ${cost.label}`}
                onClick={() => edit((costs) => costs.filter((line) => line.id !== cost.id))}>Remove</button>}
            </div>
          </li>;
        })}
      </ul>
      {adding
        ? <AddCost moveDate={plan.moveDate} onCancel={() => setAdding(false)} onAdd={(cost) => {
          edit((costs) => {
            const ids = new Set(costs.map(({ id }) => id));
            let index = 1;
            while (ids.has(`custom-${index}`)) index += 1;
            return [...costs, { ...cost, id: `custom-${index}` }];
          });
          setAdding(false);
        }} />
        : <button className="button button-outline" type="button" onClick={() => setAdding(true)}>Add a cost</button>}
    </section>
  );
}

function AddCost({ moveDate, onAdd, onCancel }: { moveDate: string; onAdd: (cost: Omit<CostLine, "id">) => void; onCancel: () => void }) {
  const id = useId();
  const [error, setError] = useState("");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const label = String(data.get("costName")).trim();
    if (!label) { setError("Enter a name for this cost."); return; }
    const date = String(data.get("costDate"));
    onAdd({
      label, kind: "custom", amount: Number(data.get("costAmount")),
      schedule: { cadence: "once", offsetDays: calendarDaysBetween(moveDate, date) },
    });
  }

  return (
    <form className="add-cost" onSubmit={add} autoComplete="off">
      <div className="add-cost-fields">
        <label htmlFor={`${id}-name`}>Cost name<input id={`${id}-name`} name="costName" required maxLength={48} placeholder="e.g. Extra baggage…" onChange={() => setError("")} /></label>
        <label htmlFor={`${id}-amount`}>Amount (₹)<input id={`${id}-amount`} name="costAmount" type="number" min={0} max={100000000} required /></label>
        <label htmlFor={`${id}-date`}>Due date<input id={`${id}-date`} name="costDate" type="date" min={moveDate} max={addCalendarDays(moveDate, 83)} defaultValue={moveDate} required /></label>
      </div>
      {error && <p role="alert" className="validation">{error}</p>}
      <div className="add-cost-actions"><button type="submit" className="button button-primary">Add cost</button><button type="button" className="button button-outline" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

export function LeverChapter({ suggestions, bufferNeeded, applied, apply, undo }: {
  suggestions: readonly LeverSuggestion[]; bufferNeeded: number; applied: LeverId | null; apply: (id: LeverId) => void; undo: () => void;
}) {
  return (
    <section className="chapter" aria-labelledby="levers-title">
      <h2 id="levers-title">Three gentle levers</h2>
      <p className="chapter-intro">Try a change to see what it does to your lowest balance.</p>
      {applied && <div className="undo-row"><span role="status">Applied · {leverCopy[applied]}</span><button className="button button-outline" type="button" onClick={undo}>Undo</button></div>}
      <ul className="chapter-list">
        {suggestions.map((lever) => <li className="lever-row" key={lever.id}>
          <div><h3>{lever.label}</h3><p>{lever.description}</p></div>
          <div className="lever-actions">
            <div className="lever-preview">
              <p>{formatINR(bufferNeeded - lever.bufferSaved)} buffer after change</p>
              {lever.bufferSaved > 0 && <p className="small-note">{formatINR(lever.bufferSaved)} less buffer</p>}
              {lever.bufferSaved === 0 && lever.lowestBalanceGain > 0 && <p className="small-note">{formatINR(lever.lowestBalanceGain)} higher low</p>}
            </div>
            <button className="button button-outline" type="button" onClick={() => apply(lever.id)} aria-label={`Apply ${lever.label.toLowerCase()}`}>Apply</button>
          </div>
        </li>)}
      </ul>
      {!suggestions.length && <p className="small-note">The current costs and dates leave no available changes.</p>}
    </section>
  );
}

export function WeekChapter({ timeline }: { timeline: Timeline }) {
  return (
    <section className="chapter" id="weeks" aria-labelledby="weeks-title">
      <h2 id="weeks-title">Week by week</h2>
      <p className="chapter-intro">Open a week to see every payment. When dates coincide, Float counts expenses before salary.</p>
      <div className="chapter-list">
        {timeline.weeks.map((week) => <details key={week.week} className="week-row">
          <summary>
            <span>Week {week.week}{" "}<span className="week-date">{formatCalendarDate(week.startDate, "d MMM")}–{formatCalendarDate(week.endDate, "d MMM")}</span></span>
            <span className="week-balance" aria-label={`Closing balance ${formatINR(week.closingBalance)}`}>{formatINR(week.closingBalance)}</span>
          </summary>
          <div className="week-detail">
            <p>Opening {formatINR(week.openingBalance)} · Lowest {formatINR(week.lowestBalance)}</p>
            {week.events.length > 0 ? <ul>{week.events.map((event) => <li key={event.id}>
              <time dateTime={event.date}>{formatCalendarDate(event.date, "d MMM")}</time><span>{event.label}</span>
              <span>{event.amount > 0 && "+"}{formatINR(event.amount)}</span>
            </li>)}</ul> : <p>No payments this week.</p>}
          </div>
        </details>)}
      </div>
    </section>
  );
}
