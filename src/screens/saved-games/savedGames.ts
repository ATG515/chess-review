import {
  type ChessAccount,
  countsInStatistics,
  type GameId,
  type GameRecord,
  type GameStore,
} from "@/core";
import type { GameMeasures, measureGames } from "@/lib/stats";
import { isSameAccount } from "../sites";

export interface SavedGames {
  games: GameRecord[];
  measures: ReadonlyMap<GameId, GameMeasures>;
}

type Store = Pick<
  GameStore,
  "listGames" | "getGame" | "getAnalysis" | "subscribe"
>;

/**
 * Reads the player's games and measures the checked ones, then again whenever
 * some change. Only what changed is read again, because the engine saves a
 * game every few seconds. Returns a function that stops it.
 */
export const watchSavedGames = (
  store: Store,
  measure: typeof measureGames,
  accounts: ChessAccount[],
  onChange: (saved: SavedGames) => void,
  /** Calls back with the games that `measure` has other answers for now. */
  watchMeasures: Store["subscribe"] = () => () => {}
): (() => void) => {
  let games = new Map<GameId, GameRecord>();
  let measures = new Map<GameId, GameMeasures>();
  let isStopped = false;
  let isReading = false;
  let needsEverything = true;
  let changed = new Set<GameId>();

  const readChanges = async () => {
    const everything = needsEverything;
    const ids = [...changed];
    needsEverything = false;
    changed = new Set();

    const found = everything
      ? await store.listGames({ accounts })
      : ((await Promise.all(ids.map((id) => store.getGame(id)))).filter(
          (game) =>
            game !== undefined &&
            accounts.some((account) => isSameAccount(game.account, account))
        ) as GameRecord[]);

    const counted = found.filter(countsInStatistics);
    const checked = await Promise.all(
      counted.map(async (game) => {
        const analysis = await store.getAnalysis(game.id, "quick");
        return analysis ? [{ game, analysis }] : [];
      })
    );
    const measured = await measure(checked.flat());
    if (isStopped) return;

    // New maps, so that whoever got the last ones sees a change.
    games = new Map(everything ? [] : games);
    measures = new Map(everything ? [] : measures);
    for (const id of ids) {
      games.delete(id);
      measures.delete(id);
    }
    for (const game of found) games.set(game.id, game);
    for (const [id, result] of measured) measures.set(id, result);
    onChange({ games: [...games.values()], measures });
  };

  const read = async () => {
    if (isReading) return;
    isReading = true;
    try {
      while (!isStopped && (needsEverything || changed.size)) {
        await readChanges();
      }
    } catch (error) {
      // What had changed is no longer known, so the next change reads it all.
      needsEverything = true;
      console.error(error);
    } finally {
      isReading = false;
    }
  };

  const readAgain = (ids: GameId[]) => {
    if (ids.length) ids.forEach((id) => changed.add(id));
    else needsEverything = true;
    void read();
  };
  const unsubscribe = store.subscribe(readAgain);
  const stopMeasures = watchMeasures(readAgain);
  void read();

  return () => {
    isStopped = true;
    unsubscribe();
    stopMeasures();
  };
};
