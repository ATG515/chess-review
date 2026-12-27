import { cx } from "../lib/cx";

export interface StepBarProps {
  /** What the steps are, read aloud: "Moves to practise". */
  label: string;
  /** Many steps get thinner bars, so that they fit a phone. */
  /** "started" is on the way to done, such as a line that is seen but not learnt. */
  steps: ("done" | "started" | "current" | "waiting")[];
}

const getGap = (steps: number) => {
  if (steps <= 10) return "gap-8";
  if (steps <= 24) return "gap-4";
  return steps <= 60 ? "gap-2" : "gap-1";
};

const FILL = {
  done: "bg-signal opacity-100",
  started: "bg-signal opacity-40",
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
      className={cx("flex w-full", getGap(steps.length))}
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
