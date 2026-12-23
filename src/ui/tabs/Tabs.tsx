import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { useSlidingIndicator } from "../lib/useSlidingIndicator";

export interface TabsProps<T extends string> {
  /** What the tabs divide, read aloud: "Time control". */
  label: string;
  /** Two to six short nouns. Leave the count out when it isn't exact. */
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  /** Spreads the tabs over the full width, for phones and panels. */
  fullWidth?: boolean;
  /**
   * Set to false where the arrow keys belong to a board. Each tab is then a stop
   * for the Tab key, and Enter opens it.
   */
  keepArrowKeys?: boolean;
  /** The section for the open tab. */
  children?: ReactNode;
}

export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  fullWidth = false,
  keepArrowKeys = true,
  children,
}: TabsProps<T>) {
  const { track, indicator } = useSlidingIndicator<HTMLDivElement>(value);

  return (
    <Base.Root
      value={value}
      onValueChange={(next) => onChange(next as T)}
      data-full={fullWidth || undefined}
      className="group/tabs flex flex-col gap-24"
    >
      <div className={fullWidth ? undefined : "scroll-row"}>
        <Base.List
          ref={track}
          aria-label={label}
          activateOnFocus={keepArrowKeys}
          className="relative inline-flex gap-4 rounded-md bg-inset p-4 group-data-full/tabs:flex"
        >
          <span ref={indicator} aria-hidden className="slide-surface" />
          {tabs.map((tab) => (
            <Base.Tab
              key={tab.value}
              value={tab.value}
              {...(!keepArrowKeys && { tabIndex: 0 })}
              data-selected={tab.value === value ? "" : undefined}
              className="group/tab relative hit-area flex h-36 cursor-pointer items-center justify-center gap-8 rounded-sm px-12 type-label-m whitespace-nowrap text-secondary select-none group-data-full/tabs:flex-1 focus-ring transition-colors motion-fast hover:text-primary data-selected:text-primary not-data-selected:wash"
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="flex h-20 items-center rounded-xs bg-inset-strong px-6 type-mono-meta text-secondary transition-colors motion-fast group-data-selected/tab:bg-ink group-data-selected/tab:text-on-ink">
                  {tab.count}
                </span>
              )}
            </Base.Tab>
          ))}
        </Base.List>
      </div>
      {children !== undefined && (
        // Not a stop itself: a press on its text would select the whole panel.
        <Base.Panel value={value} tabIndex={undefined}>
          {children}
        </Base.Panel>
      )}
    </Base.Root>
  );
}
