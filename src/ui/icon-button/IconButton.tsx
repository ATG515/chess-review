import Link from "next/link";
import type { MouseEventHandler, Ref } from "react";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Tooltip } from "../tooltip/Tooltip";

export interface IconButtonProps {
  icon: IconName;
  /** What it does. Read aloud, and shown in the tooltip. */
  label: string;
  /** A key that does the same, such as "F". Shown in the tooltip. */
  shortcut?: string;
  variant?: "primary" | "ink" | "secondary" | "ghost";
  size?: "large" | "medium" | "small";
  disabled?: boolean;
  /** Makes it a link to another page. */
  href?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT = {
  primary: "bg-signal text-on-signal hover:bg-signal-hover",
  ink: "bg-ink text-on-ink wash-ink",
  secondary: "border border-default bg-surface text-primary wash",
  ghost: "text-primary wash",
};

const SIZE = {
  large: "size-control-lg",
  medium: "size-control-md",
  small: "size-control-sm",
};

export function IconButton({
  icon,
  label,
  shortcut,
  variant = "ghost",
  size = "medium",
  disabled = false,
  href,
  onClick,
  ref,
}: IconButtonProps) {
  const className = cx(
    "relative hit-area grid shrink-0 place-items-center rounded-md focus-ring transition-colors motion-fast",
    SIZE[size],
    disabled ? "cursor-default text-disabled" : "cursor-pointer",
    disabled ? variant !== "ghost" && "bg-disabled" : VARIANT[variant]
  );
  const content = <Icon name={icon} size={size === "small" ? 16 : 20} />;

  if (href && !disabled) {
    return (
      <Tooltip label={label}>
        <Link href={href} aria-label={label} className={className}>
          {content}
        </Link>
      </Tooltip>
    );
  }
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        // Stays focusable, so the keyboard doesn't lose its place at the end
        // of a game when "Next move" turns off.
        aria-disabled={disabled || undefined}
        onClick={disabled ? undefined : onClick}
        className={className}
      >
        {content}
      </button>
    </Tooltip>
  );
}
