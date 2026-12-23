import { useEffect, useState } from "react";
import { progress } from "@/lib/progress";
import { getMomentId, type SolvedMoments } from "@/lib/stats";

/**
 * The moves the player has found while practising, so that new ones come
 * first. Undefined until they are read.
 */
export function useSolved(): SolvedMoments | undefined {
  const [solved, setSolved] = useState<SolvedMoments>();

  useEffect(() => {
    let isGone = false;
    progress
      .listPractice()
      .catch((error) => {
        // Practice works without it, only with moves that may have been found.
        console.error(error);
        return [];
      })
      .then((results) => {
        if (isGone) return;
        const found = results.filter(({ solvedAt }) => solvedAt);
        setSolved(
          new Set(
            found.map(({ gameId, ply }) =>
              getMomentId({ game: { id: gameId }, ply })
            )
          )
        );
      });
    return () => {
      isGone = true;
    };
  }, []);

  return solved;
}
