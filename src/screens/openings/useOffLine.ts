import { useEffect, useState } from "react";
import type { EngineLine, Side } from "@/core";
import { useMoveJudge } from "../useMoveJudge";
import { explainOffLine, type OffLineWords } from "./offLine";

export interface OffLineMove {
  /** The boards before and after it. */
  fens: [string, string];
  uci: string;
  /** Its place in the game, from 0. */
  index: number;
}

/**
 * What the engine has to say about a move: the words, for one that isn't in the
 * course, and who is ahead on every board it has seen. The words are undefined
 * while it looks, about a second for each new move.
 */
export function useOffLine(
  move: OffLineMove | undefined,
  player: Side
): {
  words: OffLineWords | "failed" | undefined;
  scores: Record<string, EngineLine>;
} {
  const { judge } = useMoveJudge();
  const [found, setFound] = useState<Record<string, OffLineWords | "failed">>(
    {}
  );
  const [scores, setScores] = useState<Record<string, EngineLine>>({});
  const { fens, uci, index } = move ?? {};
  const [before, after] = fens ?? [];
  const key = before && uci ? `${before} ${uci}` : undefined;
  const waiting = key !== undefined && !found[key];

  useEffect(() => {
    if (!waiting || !before || !after || !uci || index === undefined) return;
    let wanted = true;
    const run = async () => {
      let words: OffLineWords | "failed" | undefined;
      try {
        const judged = await judge(before, uci, () => wanted);
        if (judged) {
          setScores((all) => ({
            ...all,
            [before]: judged.before.lines[0],
            [after]: judged.after.lines[0],
          }));
        }
        words =
          judged &&
          explainOffLine({ fens: [before, after], uci, index }, judged, player);
      } catch (error) {
        console.error(error);
        words = "failed";
      }
      const known = words;
      if (known) setFound((all) => ({ ...all, [key!]: known }));
    };
    void run();
    return () => {
      wanted = false;
    };
  }, [waiting, key, before, after, uci, index, judge, player]);

  return { words: key === undefined ? undefined : found[key], scores };
}
