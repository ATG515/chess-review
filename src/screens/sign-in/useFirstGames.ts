import { useEffect, useState } from "react";
import type { GameRecord } from "@/core";
import { type GamesCursor, loadGames } from "@/lib/games";
import { MOST_SAVED_GAMES } from "../game-checks";
import type { PlayerFound } from "./UsernameStep";

export interface FirstGames {
  /** Newest first. */
  games: GameRecord[];
  /** Where the older games start, or null when there are none left. */
  next: GamesCursor | null;
  /** Nothing more is coming: all are here, or the site stopped answering. */
  isDone: boolean;
}

/**
 * Loads a player's games while they decide how many they want, to count them.
 * They are handed on after that, so nothing is downloaded twice.
 */
export function useFirstGames(
  found: PlayerFound | undefined
): FirstGames | undefined {
  const [loaded, setLoaded] = useState<{
    of: PlayerFound;
    first: FirstGames;
  }>();

  useEffect(() => {
    if (found?.status !== "found") return;
    const { player, start } = found;
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      let first: FirstGames = { games: [], next: start, isDone: false };
      while (first.next && !first.isDone) {
        const result = await loadGames(player, first.next, {
          minGames: 1,
          signal,
        });
        if (signal.aborted) return;
        const games = [...first.games, ...result.games];
        first = {
          games,
          next: result.next,
          isDone:
            !result.next ||
            result.status === "not-answering" ||
            games.length >= MOST_SAVED_GAMES,
        };
        setLoaded({ of: found, first });
      }
    };
    void load().catch((error: unknown) => {
      if (!signal.aborted) console.error(error);
    });
    return () => controller.abort();
  }, [found]);

  return loaded && loaded.of === found ? loaded.first : undefined;
}
