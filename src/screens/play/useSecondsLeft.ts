import { useEffect, useState } from "react";
import type { ClockState } from "@/lib/play";

/** From here the clock shows tenths. */
const TENTHS_FROM = 10_000;

/** Counts down while the clock runs, only as often as what it shows changes. */
export function useSecondsLeft(clock: ClockState): number {
  const [tick, setTick] = useState({ clock, leftMs: clock.leftMs });

  useEffect(() => {
    const { leftMs, runningSince } = clock;
    if (!runningSince) return;
    let timer: ReturnType<typeof setTimeout>;
    const count = () => {
      const left = Math.max(0, leftMs - (Date.now() - runningSince));
      setTick({ clock, leftMs: left });
      wait(left);
    };
    const wait = (left: number) => {
      if (left <= 0) return;
      timer = setTimeout(count, (left % (left > TENTHS_FROM ? 1000 : 100)) + 1);
    };
    wait(leftMs - (Date.now() - runningSince));
    return () => clearTimeout(timer);
  }, [clock]);

  return (tick.clock === clock ? tick.leftMs : clock.leftMs) / 1000;
}
