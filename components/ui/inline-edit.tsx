"use client";

import * as Popover from "@radix-ui/react-popover";
import { useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { formatINR } from "../../lib/float/format";

export function InlineEdit({ label, value, children }: {
  label: string; value: string; children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="inline-edit" aria-label={`${label}, ${value}`}>{value}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content ref={content} className="edit-popover" aria-label={label} sideOffset={8} collisionPadding={12}
          onOpenAutoFocus={(event) => {
            if (window.matchMedia("(pointer: coarse)").matches) {
              event.preventDefault();
              content.current?.focus({ preventScroll: true });
            }
          }}>
          {children(() => setOpen(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function NumberEdit({ label, amount, onChange, money = true, min = 0, max = 100000000, display }: {
  label: string; amount: number; onChange: (value: number) => void;
  money?: boolean; min?: number; max?: number; display?: string;
}) {
  return (
    <InlineEdit label={`Edit ${label}`} value={display ?? (money ? formatINR(amount) : String(amount))}>
      {(close) => <EditorField label={label} initial={String(amount)} type="number" min={min} max={max} onSave={(value) => { onChange(Number(value)); close(); }} />}
    </InlineEdit>
  );
}

export function DateEdit({ label, date, display, min = "1900-01-01", onChange, note }: {
  label: string; date: string; display: string; min?: string; onChange: (value: string) => void; note?: string;
}) {
  return (
    <InlineEdit label={`Edit ${label}`} value={display}>
      {(close) => <EditorField label={label} initial={date} type="date" min={min} max="2199-12-31" note={note} onSave={(value) => { onChange(value); close(); }} />}
    </InlineEdit>
  );
}

function EditorField({ label, initial, type, min, max, note, onSave }: {
  label: string; initial: string; type: "date" | "number"; min: number | string; max: number | string;
  note?: string; onSave: (value: string) => void;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(value);
  }

  return (
    <form className="editor-form" onSubmit={save} autoComplete="off">
      <label htmlFor={id}>{label}</label>
      <input id={id} name="value" type={type} min={min} max={max} step={type === "number" ? 1 : undefined} required
        value={value} onChange={(event) => setValue(event.target.value)}
        onFocus={(event) => { if (type === "number") event.currentTarget.select(); }} aria-describedby={note ? `${id}-note` : undefined} />
      {note && <p id={`${id}-note`} className="small-note">{note}</p>}
      <button className="button button-primary" type="submit">Apply</button>
    </form>
  );
}
