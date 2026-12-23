import { useEffect, useState } from "react";
import type { GameId, GameRecord } from "@/core";
import { progress } from "@/lib/progress";

export interface OtherGames {
  games: GameRecord[];
  accuracies: ReadonlyMap<GameId, number>;
}

const isOther = (id: GameId) => /^(computer|pgn):/.test(id);

/**
 * Games against the computer and pasted games. They belong to no chess account
 * and stay out of the statistics, so they are read apart from the others.
 */
export function useOtherGames(): OtherGames | undefined {
  const [found, setFound] = useState<OtherGames>();

  useEffect(() => {
    let lastRead = 0;
    let isGone = false;
    const read = async () => {
      const number = ++lastRead;
      const games = (await progress.listGames()).filter(({ id }) =>
        isOther(id)
      );
      const accuracies = await Promise.all(
        games.map(async ({ id, userSide }) => {
          const analysis =
            (await progress.getAnalysis(id, "quick")) ??
            (await progress.getAnalysis(id, "standard"));
          return analysis && userSide
            ? ([[id, analysis.accuracy[userSide]]] as const)
            : [];
        })
      );
      if (isGone || number !== lastRead) return;
      setFound({ games, accuracies: new Map(accuracies.flat()) });
    };
    const readSafely = () =>
      void read().catch((error: unknown) => {
        console.error(error);
        setFound((known) => known ?? { games: [], accuracies: new Map() });
      });

    readSafely();
    const stop = progress.subscribe((ids) => {
      if (!ids.length || ids.some(isOther)) readSafely();
    });
    return () => {
      isGone = true;
      stop();
    };
  }, []);

  return found;
}
