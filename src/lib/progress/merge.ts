import { StoredAnalysis, StoredGame, StoredItem } from "./types";

/*
 * What this browser keeps when the account has another version. The triggers in
 * supabase/migrations decide the same way when the browser's version arrives
 * there, so change both together.
 */

export const mergeGame = (
  local: StoredGame | undefined,
  saved: StoredGame
): StoredGame =>
  local?.dirty &&
  (local.deleted === saved.deleted || local.changedAt > saved.changedAt)
    ? local
    : saved;

export const mergeAnalysis = (
  local: StoredAnalysis | undefined,
  saved: StoredAnalysis
): StoredAnalysis =>
  local && local.analysis.version > saved.analysis.version ? local : saved;

export const mergeItem = (
  local: StoredItem | undefined,
  saved: StoredItem
): StoredItem =>
  local?.dirty && local.changedAt > saved.changedAt ? local : saved;
