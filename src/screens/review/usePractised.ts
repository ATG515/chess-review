import { useCallback, useEffect, useState } from "react";
import type { GameId } from "@/core";
import { progress } from "@/lib/progress";

/**
 * The moves of this game that the player has practised: they found the best
 * move, or asked to see it. Until then the board mustn't give it away.
 */
export function usePractised(gameId: GameId) {
  const [plies, setPlies] = useState<ReadonlySet<number>>(new Set());

  useEffect(() => {
    let isGone = false;
    progress.listPractice().then((results) => {
      if (isGone) return;
      const known = results
        .filter((result) => result.gameId === gameId)
        .filter(({ solvedAt, shownAt }) => solvedAt ?? shownAt)
        .map(({ ply }) => ply);
      setPlies((now) => new Set([...now, ...known]));
    }, console.error);
    return () => {
      isGone = true;
    };
  }, [gameId]);

  const practised = useCallback(
    (ply: number, outcome: "found" | "shown") => {
      setPlies((now) => new Set([...now, ply]));
      // The board already shows it. Without this it is only forgotten later.
      progress.recordPractice({ gameId, ply, outcome }).catch(console.error);
    },
    [gameId]
  );

  return { plies, practised };
}
