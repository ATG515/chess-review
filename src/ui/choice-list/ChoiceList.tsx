import { RadioGroup } from "@base-ui/react/radio-group";
import { ChoiceCard } from "../lib/ChoiceCard";

export interface ChoiceListProps<T extends string> {
  /** What is being chosen, read aloud: "How far back". */
  label: string;
  /** Two to six. */
  items: {
    value: T;
    label: string;
    /** What it means, in one short line. */
    detail?: string;
    /** At the end of the row, such as "41 games". */
    note?: string;
  }[];
  value: T;
  onChange: (value: T) => void;
}

/** One choice from a few, where each needs a line of explanation. */
export function ChoiceList<T extends string>({
  label,
  items,
  value,
  onChange,
}: ChoiceListProps<T>) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="flex flex-col gap-8"
    >
      {items.map((item) => (
        <ChoiceCard
          key={item.value}
          value={item.value}
          label={[item.label, item.note, item.detail]
            .filter(Boolean)
            .join(", ")}
        >
          <span className="relative flex min-w-0 flex-1 items-center gap-12 px-16 py-8 text-left">
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="type-title-m">{item.label}</span>
              {item.detail && (
                <span className="type-body-s text-secondary">
                  {item.detail}
                </span>
              )}
            </span>
            {item.note && (
              <span className="shrink-0 type-mono-meta text-primary">
                {item.note}
              </span>
            )}
          </span>
        </ChoiceCard>
      ))}
    </RadioGroup>
  );
}
