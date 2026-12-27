import { useEffect, useState } from "react";
import type { Side } from "@/core";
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
 * What there is to say about a move that isn't in the course. Undefined while
 * the engine looks at it, about a second for each new move.
 */
export function useOffLine(
  move: OffLineMove | undefined,
  player: Side
): OffLineWords | "failed" | undefined {
  const { judge } = useMoveJudge();
  const [found, setFound] = useState<Record<string, OffLineWords | "failed">>(
    {}
  );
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

  return key === undefined ? undefined : found[key];
}
