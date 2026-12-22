export interface ProgressBarProps {
  /** 0 to 100. */
  value: number;
  /** What is being done: "Checking your game". */
  label: string;
}

export function ProgressBar({ value, label }: ProgressBarProps) {
  const share = Math.min(Math.max(value, 0), 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share)}
      className="h-8 w-full overflow-hidden rounded-xs bg-inset"
    >
      <span
        className="block size-full origin-left bg-signal eval-fill"
        style={{ transform: `scaleX(${share / 100})` }}
      />
    </div>
  );
}
