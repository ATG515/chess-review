import { RadioGroup } from "@base-ui/react/radio-group";
import { useId } from "react";
import { ChoiceCard } from "../lib/ChoiceCard";

export interface TimeOption<T extends string> {
  id: T;
  /** Seconds on the clock at the start. */
  start: number;
  /** Seconds added for each move. */
  increment: number;
}

export interface TimePickerProps<T extends string> {
  /** Shortest first. "No limit" always comes before them. */
  times: readonly TimeOption<T>[];
  value: T | "none";
  onChange: (value: T | "none") => void;
}

export function TimePicker<T extends string>({
  times,
  value,
  onChange,
}: TimePickerProps<T>) {
  const heading = useId();
  const note = useId();
  return (
    <div className="flex flex-col gap-stack-gap">
      <div className="flex items-baseline justify-between gap-8">
        <span id={heading} className="type-label-m text-primary">
          Your time
        </span>
        <span id={note} className="type-caption text-secondary">
          The computer has no clock
        </span>
      </div>
      <RadioGroup
        aria-labelledby={heading}
        aria-describedby={note}
        value={value}
        onValueChange={(next) => onChange(next as T | "none")}
        className="grid grid-cols-3 gap-stack-gap tablet:grid-cols-6 tablet:gap-4"
      >
        <TimeCard value="none" label="No limit" text="No limit" />
        {times.map((time) => (
          <TimeCard key={time.id} value={time.id} {...describe(time)} />
        ))}
      </RadioGroup>
    </div>
  );
}

function TimeCard({
  value,
  label,
  text,
}: {
  value: string;
  label: string;
  text: string;
}) {
  return (
    <ChoiceCard value={value} label={label}>
      <span className="relative flex h-control-md flex-1 items-center justify-center type-label-s whitespace-nowrap">
        {text}
      </span>
    </ChoiceCard>
  );
}

/** "5 min", or "15 + 10" with seconds added for each move. */
const describe = ({ start, increment }: TimeOption<string>) => {
  const minutes = start / 60;
  const spoken = `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  return increment
    ? {
        text: `${minutes} + ${increment}`,
        label: `${spoken}, plus ${increment} seconds a move`,
      }
    : { text: `${minutes} min`, label: spoken };
};
