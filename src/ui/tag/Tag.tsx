import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface TagProps {
  /** What it is, in one or two words. Never a verb. */
  label: string;
  tone?: "neutral" | "lime" | "green" | "amber" | "coral" | "blue" | "ink";
  size?: "small" | "medium";
  icon?: IconName;
}

const TONE = {
  neutral: "bg-inset text-secondary",
  lime: "bg-signal-subtle text-accent",
  green: "bg-status-success-bg text-status-success",
  amber: "bg-status-warning-bg text-status-warning",
  coral: "bg-status-danger-bg text-status-danger",
  blue: "bg-status-info-bg text-status-info",
  ink: "bg-ink text-on-ink",
};

export function Tag({
  label,
  tone = "neutral",
  size = "small",
  icon,
}: TagProps) {
  return (
    <span
      className={cx(
        "inline-flex w-fit items-center gap-4 whitespace-nowrap",
        size === "small"
          ? "h-24 rounded-sm px-8 type-label-xs"
          : "h-28 rounded-md px-12 type-label-s",
        TONE[tone]
      )}
    >
      {icon && <Icon name={icon} size={16} />}
      {label}
    </span>
  );
}
