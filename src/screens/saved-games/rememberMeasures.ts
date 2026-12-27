import type { GameId } from "@/core";
import type { Progress } from "@/lib/progress";
import type { GameMeasures, measureGames } from "@/lib/stats";

interface Remembered {
  /** What the measures were made from, and by which way of measuring. */
  stamp: string;
  measures: GameMeasures;
}

/**
 * Measuring a game means replaying it, which takes many seconds for hundreds of
 * them. So the results are kept, and Home opens at once the next time. Without
 * a `getVersion` answer, nothing is kept.
 */
export const rememberMeasures = (
  measure: typeof measureGames,
  notes: Pick<Progress, "getNote" | "saveNote">,
  getVersion: () => string | undefined
): typeof measureGames => {
  const known = new Map<GameId, Remembered>();

  const read = async (id: GameId, stamp: string) => {
    const found = known.get(id);
    if (found?.stamp === stamp) return found.measures;
    const note = await notes.getNote(toNote(id));
    const remembered = note && (JSON.parse(note) as Remembered);
    if (!remembered || remembered.stamp !== stamp) return undefined;
    known.set(id, remembered);
    return remembered.measures;
  };

  return async (items) => {
    const version = getVersion();
    if (!version) return measure(items);

    const measures = new Map<GameId, GameMeasures>();
    const missing: { item: (typeof items)[number]; stamp: string }[] = [];
    await Promise.all(
      items.map(async (item) => {
        const { game, analysis } = item;
        const stamp = [
          version,
          game.userSide,
          analysis.preset,
          analysis.version,
          analysis.analysedAt,
        ].join();
        const found = await read(game.id, stamp);
        if (found) measures.set(game.id, found);
        else missing.push({ item, stamp });
      })
    );
    if (!missing.length) return measures;

    // Each is kept as soon as it is there. Someone who leaves halfway then only
    // waits for the rest the next time.
    await Promise.all(
      missing.map(async ({ item, stamp }) => {
        const id = item.game.id;
        const result = (await measure([item])).get(id);
        if (!result) return;
        measures.set(id, result);
        const remembered = { stamp, measures: result };
        known.set(id, remembered);
        // Nobody waits for this, and without it they are only measured again.
        void notes
          .saveNote(toNote(id), JSON.stringify(remembered))
          .catch(console.error);
      })
    );
    return measures;
  };
};

const toNote = (id: GameId) => `measures:${id}`;
