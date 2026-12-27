import { useCallback, useEffect, useRef } from "react";
import { analyseMove } from "@/lib/engine/analyseGame";
import { createStockfish } from "@/lib/engine/stockfish";
import type { UciEngine } from "@/lib/engine/uciEngine";
import type { PositionEval } from "@/types/eval";

/**
 * Judges moves tried on the board, one after the other. Starts the engine on
 * the first one.
 */
export function useMoveJudge() {
  const engine = useRef<Promise<UciEngine>>(undefined);
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const finished = useRef(new Map<string, PositionEval>());

  const stop = useCallback(() => {
    void engine.current?.then((running) => running.shutdown()).catch(() => {});
    engine.current = undefined;
    last.current = Promise.resolve();
  }, []);
  useEffect(() => stop, [stop]);

  /** Start it early, while the player is still thinking. */
  const warmUp = useCallback(() => {
    engine.current ??= createStockfish();
    return engine.current;
  }, []);

  /** Undefined when nobody is waiting for it by the time its turn comes. */
  const judge = useCallback(
    (fen: string, uciMove: string, isWanted: () => boolean) => {
      const turn = last.current.then(async () =>
        isWanted()
          ? analyseMove(await warmUp(), fen, uciMove, finished.current)
          : undefined
      );
      // The next move gets a fresh engine.
      last.current = turn.catch(stop);
      return turn;
    },
    [warmUp, stop]
  );
  return { warmUp, judge };
}

export type Judge = ReturnType<typeof useMoveJudge>["judge"];
