import { useState } from "react";
import { cx } from "../lib/cx";

export interface GameDotsProps {
  /** What the dots count, read aloud: "Games checked". */
  label: string;
  /** All the games. Leave it out while nobody knows yet. */
  total?: number;
  /** Games that have arrived: grey. */
  collected: number;
  /** Games the engine has read: lime. */
  checked?: number;
}

/** Four rows of ten. With more games than this, each dot stands for several. */
export const MOST_DOTS = 40;

/** One dot for each game, on black. */
export function GameDots({
  label,
  total,
  collected,
  checked = 0,
}: GameDotsProps) {
  const games = Math.max(total ?? MOST_DOTS, 1);
  const dots = Math.min(games, MOST_DOTS);
  const toDots = (count: number) =>
    Math.min(dots, Math.floor((count / games) * dots));

  const value = checked || collected;
  return (
    <div
      data-theme="dark"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={total === undefined ? undefined : Math.min(value, total)}
      aria-valuetext={
        total === undefined ? `${value} so far` : `${value} of ${total}`
      }
      className="grid grid-cols-10 gap-12 tablet:w-fit tablet:gap-16"
    >
      <Dots
        count={dots}
        collected={toDots(collected)}
        checked={toDots(checked)}
      />
    </div>
  );
}

function Dots({
  count,
  collected,
  checked,
}: {
  count: number;
  collected: number;
  checked: number;
}) {
  const collectedFrom = useWaveStart(collected);
  const checkedFrom = useWaveStart(checked);
  return Array.from({ length: count }, (_, i) => (
    <span
      key={i}
      className="relative aspect-square rounded-round border border-default tablet:size-36"
    >
      <Fill
        colour="bg-border-default"
        on={i < collected}
        delay={i - collectedFrom}
      />
      <Fill colour="bg-signal" on={i < checked} delay={i - checkedFrom} />
    </span>
  ));
}

/** Where the last change began, so dots that arrive together ripple in. */
function useWaveStart(value: number): number {
  const [wave, setWave] = useState({ from: 0, to: value });
  if (wave.to !== value) setWave({ from: wave.to, to: value });
  return wave.to === value ? wave.from : wave.to;
}

function Fill({
  colour,
  on,
  delay,
}: {
  colour: string;
  on: boolean;
  delay: number;
}) {
  return (
    <span
      style={{
        transitionDelay: `calc(var(--motion-fast) / 6 * ${on ? Math.max(delay, 0) : 0})`,
      }}
      className={cx(
        "absolute -inset-1 rounded-round transition-transform motion-panel starting:scale-0",
        colour,
        on ? "scale-100" : "scale-0"
      )}
    />
  );
}
