import type { GameAnalysis, GameId, GameRecord } from "@/core";
import type { Progress } from "@/lib/progress";
import type { GameMeasures, measureGames } from "@/lib/stats";

/** How this version of the app measures games. */
export interface Measuring {
  /** Changes with the code. */
  version: string;
  /** Changes when the measures hold other things than before. */
  shape: string;
}

interface Remembered {
  /** How it was measured, a comma, and what it was measured from. */
  stamp: string;
  /** Missing in what was kept before 30 December 2026. */
  shape?: string;
  measures: GameMeasures;
}

interface Item {
  game: GameRecord;
  analysis: GameAnalysis;
}

/** Two at a time, so that a new game doesn't wait behind hundreds of old ones. */
const SIDE_BY_SIDE = 2;

/** The versions that kept their results without a shape, and what it was. */
const WITHOUT_SHAPE = {
  versions: ["9cb4543451ff1e0e", "e40be96a332caf8c"],
  shape: "2ec2c8b77766946e",
};

/**
 * Measuring a game means replaying it, which takes many seconds for hundreds of
 * them. So the results are kept, and Home opens at once the next time. After a
 * change to how games are measured, the old results are used until the games
 * are measured again, which nobody waits for. `watch` then says which changed.
 * Without a `getMeasuring` answer, nothing is kept.
 */
export const rememberMeasures = (
  measure: typeof measureGames,
  notes: Pick<Progress, "getNote" | "saveNote">,
  getMeasuring: () => Measuring | undefined
) => {
  const known = new Map<GameId, Remembered>();
  const listeners = new Set<(ids: GameId[]) => void>();
  /** Once each, or a game that can't be measured would never stop. */
  const renewed = new Set<string>();

  const read = async (id: GameId) => {
    const found = known.get(id);
    if (found) return found;
    const note = await notes.getNote(toNote(id));
    return note ? (JSON.parse(note) as Remembered) : undefined;
  };

  const measureOne = async (item: Item, stamp: string, shape: string) => {
    const { id } = item.game;
    const measures = (await measure([item])).get(id);
    if (!measures) return undefined;
    const remembered = { stamp, shape, measures };
    known.set(id, remembered);
    // Nobody waits for this, and without it they are only measured again.
    void notes
      .saveNote(toNote(id), JSON.stringify(remembered))
      .catch(console.error);
    return measures;
  };

  const renew = async (old: { item: Item; stamp: string }[], shape: string) => {
    const queue = old.filter(({ stamp, item }) => {
      const key = `${item.game.id} ${stamp}`;
      return !renewed.has(key) && renewed.add(key);
    });
    const changed: GameId[] = [];
    const work = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { item, stamp } = next;
        if (await measureOne(item, stamp, shape)) changed.push(item.game.id);
      }
    };
    await Promise.allSettled(Array.from({ length: SIDE_BY_SIDE }, work));
    if (changed.length) listeners.forEach((listener) => listener(changed));
  };

  const measureRemembered: typeof measureGames = async (items) => {
    const measuring = getMeasuring();
    if (!measuring) return measure(items);
    const { version, shape } = measuring;

    const measures = new Map<GameId, GameMeasures>();
    const missing: { item: Item; stamp: string }[] = [];
    const old: typeof missing = [];
    await Promise.all(
      items.map(async (item) => {
        const { game, analysis } = item;
        const source = [
          game.userSide,
          analysis.preset,
          analysis.version,
          analysis.analysedAt,
        ].join();
        const stamp = `${version},${source}`;
        const found = await read(game.id);
        if (found?.stamp === stamp) {
          known.set(game.id, found);
          measures.set(game.id, found.measures);
        } else if (found && isUsable(found, source, shape)) {
          measures.set(game.id, found.measures);
          old.push({ item, stamp });
        } else missing.push({ item, stamp });
      })
    );

    // Each is kept as soon as it is there. Someone who leaves halfway then only
    // waits for the rest the next time.
    await Promise.all(
      missing.map(async ({ item, stamp }) => {
        const result = await measureOne(item, stamp, shape);
        if (result) measures.set(item.game.id, result);
      })
    );
    void renew(old, shape);
    return measures;
  };

  return {
    measure: measureRemembered,
    /** Returns a function to stop. */
    watch: (listener: (ids: GameId[]) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};

/** Measured from the same engine check, into something this version can read. */
const isUsable = (
  { stamp, shape }: Remembered,
  source: string,
  wanted: string
): boolean => {
  const comma = stamp.indexOf(",");
  const isKnown = WITHOUT_SHAPE.versions.includes(stamp.slice(0, comma));
  return (
    stamp.slice(comma + 1) === source &&
    (shape ?? (isKnown ? WITHOUT_SHAPE.shape : undefined)) === wanted
  );
};

const toNote = (id: GameId) => `measures:${id}`;
