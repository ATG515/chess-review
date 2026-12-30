import type { StoredItem } from "./types";

/** What a player has done with one endgame. Times are ISO 8601, in UTC. */
export interface EndgameProgress {
  /** The id of a position from src/lib/endgames. */
  endgame: string;
  startedAt: string;
  /** When they first reached its goal in Learn. */
  learntAt?: string;
  /** When they last finished a test. */
  testedAt?: string;
  /** When they first passed a test. A later failure doesn't undo it. */
  passedAt?: string;
  /** The last thing done with it. */
  lastAt: string;
}

/** Each fact is an item of its own, as in openings.ts. */
export const ENDGAME_ITEMS = "endgame ";

const PARTS = {
  started: "startedAt",
  learnt: "learntAt",
  tested: "testedAt",
  passed: "passedAt",
} as const;

export type EndgamePart = keyof typeof PARTS;

export const endgameItemId = (endgame: string, part: EndgamePart) => {
  if (!/^[a-z0-9-]{1,60}$/.test(endgame)) {
    throw new Error(`Can't be saved: ${endgame}`);
  }
  return `${ENDGAME_ITEMS}${endgame} ${part}`;
};

/** The endgame the player was last busy with comes first. */
export const readEndgames = (items: StoredItem[]): EndgameProgress[] => {
  const endgames = new Map<string, EndgameProgress>();
  for (const { id, data, deleted } of items) {
    if (deleted) continue;
    const [endgame, part] = id.slice(ENDGAME_ITEMS.length).split(" ");
    const { at } = data as { at: string };
    const progress = endgames.get(endgame) ?? {
      endgame,
      startedAt: at,
      lastAt: at,
    };
    endgames.set(endgame, progress);
    if (at < progress.startedAt) progress.startedAt = at;
    if (at > progress.lastAt) progress.lastAt = at;
    // A newer version of the app may have saved parts that this one ignores.
    if (part in PARTS && part !== "started") {
      progress[PARTS[part as EndgamePart]] = at;
    }
  }
  return [...endgames.values()].sort((a, b) =>
    b.lastAt.localeCompare(a.lastAt)
  );
};
