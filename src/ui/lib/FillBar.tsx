import { cx } from "./cx";

export interface FillBarProps {
  /**
   * How far each colour goes, 0 to 1, all of them from the left. A later one
   * covers the ones before it.
   */
  fills: { share: number; className: string }[];
  /** The height and the colour of the empty part. */
  className?: string;
}

/** One smooth bar that fills from the left. What it means is said around it. */
export const FillBar = ({
  fills,
  className = "h-6 bg-border-default",
}: FillBarProps) => (
  <span
    className={cx(
      "relative block w-full overflow-hidden rounded-round",
      className
    )}
  >
    {fills.map(({ share, className: color }) => (
      <span
        key={color}
        className={cx(
          "absolute inset-y-0 left-0 rounded-round transition-all motion-panel",
          color
        )}
        style={{ width: `${Math.min(Math.max(share, 0), 1) * 100}%` }}
      />
    ))}
  </span>
);
