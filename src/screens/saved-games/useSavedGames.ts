import { useEffect, useState } from "react";
import type { ChessAccount } from "@/core";
import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { type SavedGames, watchSavedGames } from "./savedGames";

/**
 * The account's games and what the engine's quick check says about them, kept
 * up to date. Undefined until they are read, or while there is no account.
 * Pass the same account object each time, such as one kept in state.
 */
export function useSavedGames(account?: ChessAccount): SavedGames | undefined {
  const [found, setFound] = useState<{
    account: ChessAccount;
    saved: SavedGames;
  }>();

  useEffect(() => {
    if (!account) return;
    return watchSavedGames(progress, measureGames, account, (saved) =>
      setFound({ account, saved })
    );
  }, [account]);

  // Never another account's games while the new ones are being read.
  return found?.account === account ? found?.saved : undefined;
}
