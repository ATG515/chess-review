import { Icon } from "../icon/Icon";
import { cx } from "../lib/cx";

export interface ClockProps {
  /** Seconds left. */
  seconds: number;
  /** Active is the side to move. In a review every clock is idle. */
  state?: "idle" | "active";
  /** Small beside a name, medium on its own, large on the play screen. */
  size?: "small" | "medium" | "large";
  /** Whose clock it is: "Your clock". */
  label: string;
}

const SIZE = {
  small: "h-control-sm gap-6 rounded-sm px-8",
  medium: "h-control-md gap-8 rounded-md px-12",
  large: "h-56 gap-12 rounded-lg px-16",
};

/** Under this many seconds the active clock turns red and shows tenths. */
const LOW = 10;

export function formatClock(seconds: number, tenths = false): string {
  const left = Math.max(seconds, 0);
  if (tenths && left < LOW)
    return `0:0${(Math.floor(left * 10) / 10).toFixed(1)}`;
  const whole = Math.floor(left);
  const pad = (value: number) => String(value).padStart(2, "0");
  const [h, m, s] = [
    Math.floor(whole / 3600),
    Math.floor(whole / 60) % 60,
    whole % 60,
  ];
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function Clock({
  seconds,
  state = "idle",
  size = "medium",
  label,
}: ClockProps) {
  const active = state === "active";
  const low = active && seconds < LOW;
  const time = formatClock(seconds, active);
  return (
    <span
      role="timer"
      aria-live="off"
      aria-label={`${label}, ${time}`}
      className={cx(
        "inline-flex shrink-0 items-center transition-colors motion-fast",
        SIZE[size],
        low
          ? "bg-clock-low-bg text-clock-low-text"
          : active
            ? "bg-clock-active-bg text-clock-active-text"
            : cx(
                "text-clock-idle-text",
                // Beside a name it sits on the darker page, not on a card.
                size === "small" ? "bg-surface" : "bg-clock-idle-bg"
              )
      )}
    >
      <span className={low ? "pulse" : undefined}>
        <Icon
          name={low ? "alert" : active ? "timer" : "clock"}
          size={size === "large" ? 20 : 16}
        />
      </span>
      <span
        className={size === "large" ? "type-mono-clock-l" : "type-mono-clock-m"}
      >
        {time}
      </span>
    </span>
  );
}
