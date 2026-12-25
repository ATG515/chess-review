import { useMemo } from "react";
import type { ChessAccount, TimeClass } from "@/core";
import { type SavedGames, useSavedGames } from "../saved-games";
import { toAccountsKey } from "../sites";
import { findBatch } from "./batches";
import { useGameChecks } from "./index";

/**
 * `useSavedGames`, with only the measures that Home's statistics are from. So
 * the pages behind Home say the same as Home during a big check.
 */
export function useCountedGames(
  accounts: ChessAccount[],
  timeClass: TimeClass | null | undefined
): SavedGames | undefined {
  const saved = useSavedGames(accounts);
  const checks = useGameChecks();
  // Just after switching, the job may still be about the other account.
  const isSame =
    toAccountsKey(checks.accounts ?? []) === toAccountsKey(accounts);
  const phase = isSame ? checks.phase : "idle";
  const batch = isSame ? checks.batch : undefined;
  return useMemo(() => {
    if (!saved) return undefined;
    const { games, measures } = saved;
    const counted = findBatch({ phase, batch }, games, measures, timeClass);
    return counted ? { games, measures: counted.measures } : saved;
  }, [saved, phase, batch, timeClass]);
}
