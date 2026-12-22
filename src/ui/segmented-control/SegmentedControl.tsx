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
  /** Equal parts over the full width, for phones and panels. */
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  label,
  items,
  value,
  onChange,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const { track, indicator } = useSlidingIndicator<HTMLDivElement>(value);

  return (
    <RadioGroup
      ref={track}
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      data-full={fullWidth || undefined}
      className="group/segments relative inline-flex data-full:flex gap-4 rounded-md bg-inset p-4"
    >
      <span ref={indicator} aria-hidden className="slide-surface" />
      {items.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          nativeButton
          render={<button type="button" />}
          data-selected={item.value === value ? "" : undefined}
          className="relative hit-area flex h-control-sm group-data-full/segments:h-36 group-data-full/segments:flex-1 justify-center cursor-pointer items-center rounded-sm px-12 type-label-s whitespace-nowrap text-secondary select-none focus-ring transition-colors motion-fast data-selected:text-primary not-data-selected:wash"
        >
          {item.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
