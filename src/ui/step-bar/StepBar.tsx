import { cx } from "../lib/cx";

export interface StepBarProps {
  /** What the steps are, read aloud: "Moves to practise". */
  label: string;
  /** Three or so. */
  steps: ("done" | "current" | "waiting")[];
}

const FILL = {
  done: "bg-signal opacity-100",
  current: "bg-ink opacity-100",
  waiting: "opacity-0",
};

export function StepBar({ label, steps }: StepBarProps) {
  const current = steps.indexOf("current");
  const done = steps.filter((step) => step === "done").length;
  return (
    <div
      role="img"
      aria-label={`${label}: ${
        current === -1
          ? `${done} of ${steps.length} done`
          : `${current + 1} of ${steps.length}`
      }`}
      className="flex w-full gap-8"
    >
      {steps.map((step, index) => (
        <span
          key={index}
          className="h-6 flex-1 overflow-hidden rounded-round bg-border-default"
        >
          <span
            className={cx(
              "block size-full rounded-round transition-opacity motion-panel",
              FILL[step]
            )}
          />
        </span>
      ))}
    </div>
  );
}
