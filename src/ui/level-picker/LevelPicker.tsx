import { RadioGroup } from "@base-ui/react/radio-group";
import { useId } from "react";
import { ChoiceCard } from "../lib/ChoiceCard";

export interface LevelPickerProps {
  /** Easiest first. */
  levels: readonly { id: string; name: string; rating: number }[];
  value: string;
  onChange: (id: string) => void;
}

export function LevelPicker({ levels, value, onChange }: LevelPickerProps) {
  const heading = useId();
  return (
    <div className="flex flex-col gap-stack-gap">
      <span id={heading} className="type-label-m text-primary">
        Level
      </span>
      <RadioGroup
        aria-labelledby={heading}
        value={value}
        onValueChange={(next) => onChange(next as string)}
        className="grid grid-cols-2 gap-stack-gap tablet:grid-cols-3"
      >
        {levels.map(({ id, name, rating }) => (
          <ChoiceCard key={id} value={id} label={`${name}, about ${rating}`}>
            <span className="relative flex min-w-0 flex-col items-start gap-4 px-12 py-12 tablet:gap-24">
              <span className="type-title-m">{name}</span>
              <span className="type-numeral-s">{rating}</span>
            </span>
          </ChoiceCard>
        ))}
      </RadioGroup>
    </div>
  );
}
