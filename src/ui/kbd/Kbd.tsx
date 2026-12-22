import { cx } from "../lib/cx";

export interface KbdProps {
  /** One key: "F", "Esc", "←". */
  label: string;
  /** Dark on black surfaces such as tooltips. */
  tone?: "light" | "dark";
}

export function Kbd({ label, tone = "light" }: KbdProps) {
  return (
    <kbd
      aria-hidden
      className={cx(
        "inline-flex h-24 min-w-24 shrink-0 items-center justify-center rounded-xs border px-6 type-mono-meta",
        tone === "light"
          ? "border-default bg-raised text-secondary"
          : "border-on-ink bg-ink text-on-ink-muted"
      )}
    >
      {label}
    </kbd>
  );
}
