import { useEffect, useMemo, useRef, useState } from "react";
import type { ChessAccount } from "@/core";
import { progress } from "@/lib/progress";
import { getPeriodStart, isWithin, usePeriod } from "../period";
import { toAccountsKey } from "../sites";
import { measureSavedGames, watchMeasures } from "./measureSavedGames";
import { type SavedGames, watchSavedGames } from "./savedGames";

/**
 * The games of these accounts, from the period the player chose, and what the engine's quick check says about
 * them, kept up to date. Undefined until they are read, or without an account.
 */
export function useSavedGames(
  accounts: ChessAccount[]
): SavedGames | undefined {
  // Not the list: it is a new one whenever the player's ratings change.
  const key = toAccountsKey(accounts);
  const latest = useRef(accounts);
  const [found, setFound] = useState<{ key: string; saved: SavedGames }>();

  useEffect(() => {
    latest.current = accounts;
  });
  useEffect(() => {
    if (!key) return;
    return watchSavedGames(
      progress,
      measureSavedGames,
      latest.current,
      (saved) => setFound({ key, saved }),
      watchMeasures
    );
  }, [key]);

  // Never another account's games while the new ones are being read.
  const saved = found?.key === key ? found.saved : undefined;
  const period = usePeriod();
  return useMemo(() => {
    if (!saved || !period) return undefined;
    const start = getPeriodStart(period);
    return start
      ? { ...saved, games: saved.games.filter(isWithin(start)) }
      : saved;
  }, [saved, period]);
}
