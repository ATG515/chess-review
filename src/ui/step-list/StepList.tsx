import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface Step {
  /** "Checking every move", or "Collected your games" once it is done. */
  label: string;
  state: "done" | "active" | "waiting";
  /** A short fact: "24 of 37". */
  value?: string;
}

export interface StepListProps {
  steps: Step[];
}

const STATE = { done: "Done:", active: "Now:", waiting: "Next:" };

/** What is done, what is happening and what comes next, on black. */
export function StepList({ steps }: StepListProps) {
  return (
    <ol data-theme="dark" className="flex w-full flex-col">
      {steps.map(({ label, state, value }, i) => (
        <li
          key={i}
          aria-current={state === "active" ? "step" : undefined}
          className="flex h-44 items-center gap-12"
        >
          <span className="relative grid size-20 shrink-0 place-items-center text-accent">
            <span
              className={cx(
                "absolute rounded-round transition motion-panel",
                state === "active"
                  ? "size-12 bg-signal"
                  : "size-8 bg-icon-secondary",
                state === "done" && "scale-0 opacity-0"
              )}
            />
            {state === "done" && (
              <span className="transition motion-panel starting:scale-0 starting:opacity-0">
                <Icon name="check-circle" />
              </span>
            )}
          </span>
          <span
            className={cx(
              "flex-1 type-label-l",
              state === "waiting" ? "text-tertiary" : "text-on-ink"
            )}
          >
            <span className="sr-only">{STATE[state]} </span>
            {label}
          </span>
          {value && (
            <span
              className={cx(
                "type-mono-notation",
                state === "active" ? "text-accent" : "text-tertiary"
              )}
            >
              {value}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
