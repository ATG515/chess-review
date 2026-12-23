import type { GameRecord } from "@/core";

/** "600" or "180+2". Undefined for daily and untimed games. */
export const getTimeControl = (
  timeControl: string
): { start: number; increment: number } | undefined => {
  const [, start, increment] = /^(\d+)(?:\+(\d+))?$/.exec(timeControl) ?? [];
  return start && Number(start) > 0
    ? { start: Number(start), increment: Number(increment ?? 0) }
    : undefined;
};

/** Undefined when the game has no usable clocks. */
export const getClock = ({
  clocks,
  moves,
  timeControl,
}: Pick<GameRecord, "clocks" | "moves" | "timeControl">) => {
  const control = getTimeControl(timeControl);
  if (!control || clocks?.length !== moves.length) return undefined;

  return {
    /** The time spent on the move at this ply, and what was left after it. */
    readMove: (ply: number) => {
      const secondsLeft = clocks[ply - 1];
      const before = ply > 2 ? clocks[ply - 3] : control.start;
      return {
        seconds: Math.max(0, before + control.increment - secondsLeft),
        secondsLeft,
      };
    },
  };
};
