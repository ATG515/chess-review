import type { TimeClass } from "@/core";

/** As a PGN writes it: seconds at the start, then seconds added per move. */
export type TimeControlId = "60" | "180+2" | "300" | "600" | "900+10";

export interface TimeControl {
  id: TimeControlId;
  /** Seconds on the player's clock at the start. The computer has no clock. */
  start: number;
  /** Seconds the player gets for each move. */
  increment: number;
  timeClass: TimeClass;
}

/** Shortest first. A game without one of these has no time limit. */
export const TIME_CONTROLS: readonly TimeControl[] = [
  { id: "60", start: 60, increment: 0, timeClass: "bullet" },
  { id: "180+2", start: 180, increment: 2, timeClass: "blitz" },
  { id: "300", start: 300, increment: 0, timeClass: "blitz" },
  { id: "600", start: 600, increment: 0, timeClass: "rapid" },
  { id: "900+10", start: 900, increment: 10, timeClass: "rapid" },
];

export const getTimeControl = (id: TimeControlId): TimeControl => {
  const control = TIME_CONTROLS.find((option) => option.id === id);
  if (!control) throw new Error(`Unknown time control: ${id}`);
  return control;
};
