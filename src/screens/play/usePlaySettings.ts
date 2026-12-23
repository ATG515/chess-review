import { useEffect, useState } from "react";
import {
  type LevelId,
  LEVELS,
  type SideChoice,
  TIME_CONTROLS,
  type TimeControlId,
} from "@/lib/play";
import { progress } from "@/lib/progress";

export type TimeChoice = TimeControlId | "none";

interface Choices {
  level: LevelId;
  side: SideChoice;
  time: TimeChoice;
}

const SETTING = "playComputer";
const SIDES: SideChoice[] = ["white", "black", "random"];

export const nearestLevel = (rating: number): LevelId =>
  LEVELS.reduce((best, level) =>
    Math.abs(level.rating - rating) < Math.abs(best.rating - rating)
      ? level
      : best
  ).id;

/**
 * The level, side and time to offer: what was picked now, or else what was played
 * last, or else the level nearest the player's rating.
 */
export function usePlaySettings(rating: number | undefined) {
  const [last, setLast] = useState<Partial<Choices>>({});
  const [picked, setPicked] = useState<Partial<Choices>>({});

  useEffect(() => {
    let left = false;
    progress
      .getSetting<{ level?: string; side?: string; time?: string }>(SETTING)
      .then((saved) => {
        if (left || !saved) return;
        setLast({
          level: LEVELS.find(({ id }) => id === saved.level)?.id,
          side: SIDES.find((side) => side === saved.side),
          time: TIME_CONTROLS.find(({ id }) => id === saved.time)?.id,
        });
      })
      .catch(console.error);
    return () => {
      left = true;
    };
  }, []);

  const choices: Choices = {
    level:
      picked.level ??
      last.level ??
      (rating === undefined ? "evenMatch" : nearestLevel(rating)),
    side: picked.side ?? last.side ?? "white",
    time: picked.time ?? last.time ?? "none",
  };
  return {
    ...choices,
    pick: (change: Partial<Choices>) => setPicked({ ...picked, ...change }),
    remember: () =>
      void progress.saveSetting(SETTING, { ...choices }).catch(console.error),
  };
}
