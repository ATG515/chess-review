import { useCallback, useEffect, useRef, useState } from "react";
import type { GameId } from "@/core";
import { analyseGame } from "@/lib/engine/analyseGame";
import { createStockfish } from "@/lib/engine/stockfish";
import { progress } from "@/lib/progress";
import { showToast } from "@/ui";

/**
 * Checks single games on request, one after the other, with the same quick
 * check as the newest games get. The saved result then reaches the list.
 */
export function useCheckGame() {
  const [checking, setChecking] = useState<ReadonlySet<GameId>>(new Set());
  const queue = useRef<GameId[]>([]);
  const isRunning = useRef(false);
  const isGone = useRef(false);

  useEffect(() => {
    isGone.current = false;
    return () => {
      isGone.current = true;
      queue.current = [];
    };
  }, []);

  const run = useCallback(async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    let engine: Awaited<ReturnType<typeof createStockfish>> | undefined;
    try {
      while (queue.current.length) {
        const id = queue.current[0];
        try {
          const game = await progress.getGame(id);
          if (game) {
            engine ??= await createStockfish();
            await progress.saveAnalysis(
              await analyseGame(engine, game, { preset: "quick" })
            );
          }
        } catch (error) {
          console.error(error);
          if (!isGone.current) {
            showToast({
              message: "That game couldn’t be checked",
              tone: "error",
            });
          }
        }
        queue.current = queue.current.filter((waiting) => waiting !== id);
        setChecking(new Set(queue.current));
      }
    } finally {
      engine?.shutdown();
      isRunning.current = false;
    }
  }, []);

  const check = useCallback(
    (id: GameId) => {
      if (queue.current.includes(id)) return;
      queue.current = [...queue.current, id];
      setChecking(new Set(queue.current));
      void run();
    },
    [run]
  );

  return { checking, check };
}
