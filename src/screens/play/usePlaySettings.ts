import { useEffect, useState } from "react";
import { type LevelId, LEVELS, type SideChoice } from "@/lib/play";
import { progress } from "@/lib/progress";

interface Choices {
  level: LevelId;
  side: SideChoice;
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
 * The level and side to offer: what was picked now, or else what was played
 * last, or else the level nearest the player's rating.
 */
export function usePlaySettings(rating: number | undefined) {
  const [last, setLast] = useState<Partial<Choices>>({});
  const [picked, setPicked] = useState<Partial<Choices>>({});

  useEffect(() => {
    let left = false;
    progress
      .getSetting<{ level?: string; side?: string }>(SETTING)
      .then((saved) => {
        if (left || !saved) return;
        setLast({
          level: LEVELS.find(({ id }) => id === saved.level)?.id,
          side: SIDES.find((side) => side === saved.side),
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
  };
  return {
    ...choices,
    pick: (change: Partial<Choices>) => setPicked({ ...picked, ...change }),
    remember: () =>
      void progress
        .saveSetting(SETTING, { level: choices.level, side: choices.side })
        .catch(console.error),
  };
}
