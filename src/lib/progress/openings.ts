import type { Json, StoredItem } from "./types";

/** What a player has done in one opening. Times are ISO 8601, in UTC. */
export interface OpeningProgress {
  /** An OpeningId from src/lib/learn. */
  opening: string;
  /** When the player first opened its lesson. */
  startedAt: string;
  /** When they finished or skipped the reading. Missing until then. */
  readAt?: string;
  /**
   * One per branch played to its end. `moves` starts after the opening's own
   * moves, such as "Bc5 c3 Nf6 d3".
   */
  learnt: { moves: string; learntAt: string }[];
  /**
   * Branches the player is in the middle of, latest first, and how far they
   * got. At most one for each first move.
   */
  halfway: { moves: string; reachedAt: string }[];
  /** The latest practice of each branch, learnt or halfway. */
  practised: PractisedBranch[];
  /** The last thing done in it, to offer "Carry on". */
  lastAt: string;
}

export interface PractisedBranch {
  moves: string;
  practisedAt: string;
  /** How many times in a row it went without a slip or help. */
  cleanRuns: number;
}

/**
 * Each fact is an item of its own, so that two devices never undo each other:
 * getting halfway on one can't replace having learnt a branch on the other.
 * They are settings, because the database takes no new kinds of item.
 */
export const OPENING_ITEMS = "opening ";

type Part = "started" | "read" | "learnt" | "halfway" | "practised";

/** The database refuses longer ids, which would hold up everything after it. */
const MAX_ID_LENGTH = 150;

export const openingItemId = (opening: string, part: Part, moves?: string) => {
  const id = [`${OPENING_ITEMS}${opening}`, part, ...(moves ? [moves] : [])];
  const text = id.join(" ");
  if (!/^[a-z0-9-]+$/.test(opening) || text.length > MAX_ID_LENGTH) {
    throw new Error(`Can't be saved: ${text}`);
  }
  return text;
};

/** Whether the branch `moves` goes at least as far as `earlier`. */
const covers = (moves: string, earlier: string) =>
  `${moves} `.startsWith(`${earlier} `);

/** Going back to an earlier move doesn't lose how far the player got. */
export const furthest = (
  current: Json | undefined,
  moves: string,
  at: string
): Json => {
  const before = (current as { moves: string } | undefined)?.moves;
  return { moves: before && covers(before, moves) ? before : moves, at };
};

export const afterPractice = (
  current: Json | undefined,
  clean: boolean,
  at: string
): Json => {
  const before = current as { cleanRuns: number } | undefined;
  return { at, cleanRuns: clean ? (before?.cleanRuns ?? 0) + 1 : 0 };
};

const DAY_MS = 86_400_000;
const DAYS_AFTER_A_SLIP = 1;
/** By how many times in a row the branch went well since it was learnt. */
const DAYS_TO_REMEMBER = [3, 7, 16, 35, 90];

/**
 * When a branch should be played again. Past that, it is fading. `moves` is as
 * in `learnt` or `halfway`. Undefined if the player doesn't know the branch.
 */
export const dueAt = (
  progress: OpeningProgress,
  moves: string
): Date | undefined => {
  const isIt = (branch: { moves: string }) => branch.moves === moves;
  const practised = progress.practised.find(isIt);
  const times = [
    progress.learnt.find(isIt)?.learntAt,
    progress.halfway.find(isIt)?.reachedAt,
    practised?.practisedAt,
  ].flatMap((at) => (at ? [Date.parse(at)] : []));
  if (times.length === 0) return undefined;

  const longest = DAYS_TO_REMEMBER.length - 1;
  const days =
    practised?.cleanRuns === 0
      ? DAYS_AFTER_A_SLIP
      : DAYS_TO_REMEMBER[Math.min(practised?.cleanRuns ?? 0, longest)];
  return new Date(Math.max(...times) + days * DAY_MS);
};

/** The opening the player was last busy with comes first. */
export const readOpenings = (items: StoredItem[]): OpeningProgress[] => {
  const openings = new Map<string, OpeningProgress>();
  for (const item of items) {
    if (item.deleted) continue;
    const [opening, part, ...branch] = item.id
      .slice(OPENING_ITEMS.length)
      .split(" ");
    const { at, moves, cleanRuns } = item.data as {
      at: string;
      moves: string;
      cleanRuns: number;
    };
    const progress = openings.get(opening) ?? {
      opening,
      startedAt: at,
      learnt: [],
      halfway: [],
      practised: [],
      lastAt: at,
    };
    openings.set(opening, progress);
    if (at < progress.startedAt) progress.startedAt = at;
    if (at > progress.lastAt) progress.lastAt = at;

    // A newer version of the app may have saved parts that this one ignores.
    if (part === "read") progress.readAt = at;
    if (part === "learnt") {
      progress.learnt.push({ moves: branch.join(" "), learntAt: at });
    }
    if (part === "practised") {
      progress.practised.push({
        moves: branch.join(" "),
        practisedAt: at,
        cleanRuns,
      });
    }
    if (part === "halfway") progress.halfway.push({ moves, reachedAt: at });
  }

  for (const progress of openings.values()) {
    progress.learnt.sort((a, b) => a.learntAt.localeCompare(b.learntAt));
    progress.halfway = progress.halfway
      .filter(
        ({ moves }) => !progress.learnt.some((l) => covers(l.moves, moves))
      )
      .sort((a, b) => b.reachedAt.localeCompare(a.reachedAt));
  }
  return [...openings.values()].sort((a, b) =>
    b.lastAt.localeCompare(a.lastAt)
  );
};
