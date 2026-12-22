import { useId, useState } from "react";
import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";
import { slideLayout } from "../lib/slideLayout";
import { nameBlunders, type Stage } from "./StageCard";
import { StageStats } from "./StageStats";

export interface StageListProps {
  stages: Stage[];
}

/** The other stages on a phone: one line each, which opens. */
export function StageList({ stages }: StageListProps) {
  const id = useId();
  const [open, setOpen] = useState<string>();
  return (
    <div className="rounded-2xl bg-surface px-20 py-4 text-primary shadow-elevation-1">
      {stages.map(({ id: stage, title, blunders, stats }, index) => {
        const isOpen = stage === open;
        const panel = `${id}-${stage}`;
        return (
          <div
            key={stage}
            data-slide
            className={cx(index > 0 && "border-t border-subtle")}
          >
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={isOpen ? panel : undefined}
                onClick={() =>
                  slideLayout(() => setOpen(isOpen ? undefined : stage))
                }
                className="flex h-64 w-full cursor-pointer items-center gap-8 rounded-md text-left focus-ring"
              >
                <span className="flex-1 type-title-l">{title}</span>
                <span className="type-numeral-xs">{blunders}</span>
                <span className="type-body-s text-secondary">
                  {nameBlunders(blunders)}
                </span>
                <span
                  className={cx(
                    "grid transition-transform motion-panel",
                    isOpen && "rotate-180"
                  )}
                >
                  <Icon name="chevron-down" size={16} />
                </span>
              </button>
            </h3>
            {isOpen && (
              <div
                id={panel}
                className="pb-16 transition-opacity motion-panel starting:opacity-0"
              >
                <StageStats {...stats} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
