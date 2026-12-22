import { Radio } from "@base-ui/react/radio";
import type { ReactNode } from "react";

/**
 * One card in a group where a single card is chosen. The chosen look is a layer
 * that fades in, so choosing never moves the content.
 */
export function ChoiceCard({
  value,
  label,
  children,
}: {
  value: string;
  /** Read aloud in place of what the card shows. */
  label: string;
  children: ReactNode;
}) {
  return (
    <Radio.Root
      value={value}
      aria-label={label}
      nativeButton
      render={<button type="button" />}
      className="group relative flex min-w-0 cursor-pointer rounded-md bg-inset text-primary select-none focus-ring wash"
    >
      <span
        aria-hidden
        className="absolute inset-0 rounded-md border-2 border-strong bg-signal-subtle opacity-0 transition-opacity motion-fast group-data-checked:opacity-100"
      />
      {children}
    </Radio.Root>
  );
}
