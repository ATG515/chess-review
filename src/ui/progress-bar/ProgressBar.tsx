export interface ProgressBarProps {
  /** 0 to 100. */
  value: number;
  /** What is being done: "Checking your game". */
  label: string;
  /** Where to cut the bar into parts, each 0 to 100. */
  marks?: number[];
}

export function ProgressBar({ value, label, marks = [] }: ProgressBarProps) {
  const share = Math.min(Math.max(value, 0), 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share)}
      className="relative h-8 w-full overflow-hidden rounded-xs bg-inset"
    >
      <span
        className="block size-full origin-left bg-signal eval-fill"
        style={{ transform: `scaleX(${share / 100})` }}
      />
      {marks.map((mark) => (
        <span
          key={mark}
          className="absolute inset-y-0 w-2 -translate-x-1/2 bg-surface"
          style={{ left: `${mark}%` }}
        />
      ))}
    </div>
  );
}
