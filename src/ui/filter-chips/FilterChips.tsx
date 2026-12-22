import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";

export interface FilterChipsProps<T extends string> {
  /** What is being narrowed, read aloud: "Result". */
  label: string;
  /** "All" first. One word each where possible. */
  chips: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function FilterChips<T extends string>({
  label,
  chips,
  value,
  onChange,
}: FilterChipsProps<T>) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="flex flex-wrap gap-8"
    >
      {chips.map((chip) => (
        <Radio.Root
          key={chip.value}
          value={chip.value}
          nativeButton
          render={<button type="button" />}
          className="relative hit-area flex h-control-sm cursor-pointer items-center rounded-sm border border-default px-12 type-label-s whitespace-nowrap text-secondary select-none focus-ring transition-colors motion-fast hover:border-strong hover:text-primary data-checked:border-transparent data-checked:bg-ink data-checked:text-on-ink"
        >
          {chip.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
