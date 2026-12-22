import { useEffect, useState } from "react";
import type { ChessAccount } from "@/core";
import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { type SavedGames, watchSavedGames } from "./savedGames";

/**
 * The account's games and what the engine's quick check says about them, kept
 * up to date. Undefined until they are read, or while there is no account.
 */
export function useSavedGames(account?: ChessAccount): SavedGames | undefined {
  // Not the object: it is a new one whenever the player's ratings change.
  const { site, username } = account ?? {};
  const key = `${site}:${username}`;
  const [found, setFound] = useState<{ key: string; saved: SavedGames }>();

  useEffect(() => {
    if (!site || !username) return;
    return watchSavedGames(
      progress,
      measureGames,
      { site, username },
      (saved) => setFound({ key: `${site}:${username}`, saved })
    );
  }, [site, username]);

  // Never another account's games while the new ones are being read.
  return found?.key === key ? found.saved : undefined;
}
