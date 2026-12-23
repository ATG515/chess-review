import type { ComponentProps } from "react";
import type { ClockState } from "@/lib/play";
import { PlayerRow } from "@/ui";
import { useSecondsLeft } from "./useSecondsLeft";

/** On its own, so that a tick of the clock draws nothing but this row. */
export function TimedPlayerRow({
  clock,
  ...row
}: Omit<ComponentProps<typeof PlayerRow>, "clock"> & { clock: ClockState }) {
  const seconds = useSecondsLeft(clock);
  return (
    <PlayerRow
      {...row}
      clock={{ seconds, active: clock.runningSince !== undefined }}
    />
  );
}
