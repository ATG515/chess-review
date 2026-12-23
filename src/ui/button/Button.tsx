import Link from "next/link";
import type { MouseEventHandler, Ref } from "react";
import { Icon, type IconName } from "../icon/Icon";
import { cx } from "../lib/cx";
import { Spinner } from "./Spinner";

export type ButtonVariant =
  "primary" | "ink" | "secondary" | "ghost" | "danger";
/** "huge" is for the landing page only. */
export type ButtonSize = "huge" | "large" | "medium" | "small";

export interface ButtonProps {
  /** Verb first, in sentence case: "Import games". */
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  /** Turn a button off only when the reason is visible nearby. */
  disabled?: boolean;
  /** Keeps the width and shows a spinner in place of the label. */
  loading?: boolean;
  /** Fills the width it is given. For phones and narrow panels. */
  fullWidth?: boolean;
  /** Makes it a link to another page. */
  href?: string;
  type?: "button" | "submit";
  onClick?: MouseEventHandler<HTMLElement>;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-signal text-on-signal hover:bg-signal-hover",
  ink: "bg-ink text-on-ink wash-ink",
  secondary: "border border-default bg-surface text-primary wash",
  ghost: "text-primary wash",
  danger: "bg-status-danger-bg text-status-danger wash",
};

const SIZE: Record<ButtonSize, string> = {
  huge: "h-control-xl gap-8 rounded-3xl px-24 type-label-l",
  large: "h-control-lg gap-8 rounded-md px-20 type-label-l",
  medium: "h-control-md gap-8 rounded-md px-16 type-label-m",
  small: "h-control-sm gap-6 rounded-md px-12 type-label-s",
};

const SHAPE =
  "hit-area relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none focus-ring transition-colors motion-fast";

export function Button({
  label,
  variant = "secondary",
  size = "medium",
  leadingIcon,
  trailingIcon,
  disabled = false,
  loading = false,
  fullWidth = false,
  href,
  type = "button",
  onClick,
  ref,
}: ButtonProps) {
  const iconSize = size === "small" ? 16 : 20;
  const className = cx(
    SHAPE,
    SIZE[size],
    disabled
      ? "pointer-events-none bg-disabled text-disabled"
      : VARIANT[variant],
    fullWidth && "w-full"
  );
  const content = (
    <>
      {leadingIcon && <Icon name={leadingIcon} size={iconSize} />}
      {label}
      {trailingIcon && <Icon name={trailingIcon} size={iconSize} />}
    </>
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={className} onClick={onClick}>
        {content}
      </Link>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      className={className}
      disabled={disabled}
      aria-busy={loading || undefined}
      onClick={loading ? undefined : onClick}
    >
      {loading ? (
        <>
          <span className="inline-flex items-center gap-8 opacity-0">
            {content}
          </span>
          <span className="absolute inset-0 grid place-items-center">
            <Spinner />
          </span>
        </>
      ) : (
        content
      )}
    </button>
  );
}
