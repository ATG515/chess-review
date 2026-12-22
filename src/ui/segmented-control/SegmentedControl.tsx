import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { useSlidingIndicator } from "../lib/useSlidingIndicator";

export interface SegmentedControlProps<T extends string> {
  /** What is being chosen, read aloud: "Board view". */
  label: string;
  /** Two to four, one or two words each. */
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  label,
  items,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { track, indicator } = useSlidingIndicator<HTMLDivElement>(value);

  return (
    <RadioGroup
      ref={track}
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className="relative inline-flex gap-4 rounded-md bg-inset p-4"
    >
      <span ref={indicator} aria-hidden className="slide-surface" />
      {items.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          nativeButton
          render={<button type="button" />}
          data-selected={item.value === value ? "" : undefined}
          className="relative hit-area flex h-control-sm cursor-pointer items-center rounded-sm px-12 type-label-s whitespace-nowrap text-secondary select-none focus-ring transition-colors motion-fast data-selected:text-primary not-data-selected:wash"
        >
          {item.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
