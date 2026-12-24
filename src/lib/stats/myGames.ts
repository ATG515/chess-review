import {
  type GameOutcome,
  type GameRecord,
  outcomeForUser,
  type TimeClass,
} from "@/core";

export type TimeClassTab = "all" | "blitz" | "bullet" | "rapid";

export interface MyGamesFilters {
  tab: TimeClassTab;
  /** "2026-12", in the device's time zone. Leave out for every month. */
  month?: string;
  /** Leave out for "All". */
  outcome?: GameOutcome;
  /** Matches the opponent's name or the opening. */
  search?: string;
}

export interface MyGames {
  /** Games in the month. */
  tabs: Record<TimeClassTab, number>;
  /** Months with games, newest first. */
  months: string[];
  /** For the tab and month. The search and outcome don't change it. */
  totals: Record<GameOutcome, number>;
  /** Newest day first, and newest game first within a day. */
  days: { date: string; games: GameRecord[] }[];
  matches: {
    count: number;
    totals: Record<GameOutcome, number>;
    /** Set when a search matched games of one opening only. */
    opening?: string;
  };
}

/**
 * Everything on Review games. Games the user didn't play in are left out, unless
 * they pasted them.
 */
export const getMyGames = (
  games: GameRecord[],
  { tab, month, outcome, search = "" }: MyGamesFilters
): MyGames => {
  const all = games
    .flatMap((game) => getEntry(game) ?? [])
    .sort((a, b) => b.game.endedAt.localeCompare(a.game.endedAt));

  const inMonth = all.filter(({ date }) => !month || date.startsWith(month));
  const inTab = inMonth.filter(({ game }) => isInTab(game.timeClass, tab));

  const words = simplify(search).split(" ").filter(Boolean);
  const matches = inTab.filter(
    (entry) =>
      (!outcome || entry.outcome === outcome) &&
      words.every((word) => entry.text.includes(word))
  );

  const days = new Map<string, GameRecord[]>();
  for (const { game, date } of matches) {
    const day = days.get(date);
    if (day) day.push(game);
    else days.set(date, [game]);
  }

  const countTab = (option: TimeClassTab) =>
    inMonth.filter(({ game }) => isInTab(game.timeClass, option)).length;
  const openings = new Set(matches.map(({ game }) => game.opening?.family));

  return {
    tabs: {
      all: countTab("all"),
      blitz: countTab("blitz"),
      bullet: countTab("bullet"),
      rapid: countTab("rapid"),
    },
    months: [...new Set(all.map(({ date }) => date.slice(0, 7)))],
    totals: countOutcomes(inTab),
    days: [...days].map(([date, dayGames]) => ({ date, games: dayGames })),
    matches: {
      count: matches.length,
      totals: countOutcomes(matches),
      opening:
        words.length && openings.size === 1 ? [...openings][0] : undefined,
    },
  };
};

interface Entry {
  game: GameRecord;
  /** Missing for a pasted game that others played, or that has no result. */
  outcome?: GameOutcome;
  /** "2026-12-21", on the device's calendar. */
  date: string;
  /** What a search looks in. */
  text: string;
}

/** Remembered, so that typing in the search stays quick with many games. */
const entries = new WeakMap<GameRecord, Entry>();

const getEntry = (game: GameRecord): Entry | undefined => {
  const known = entries.get(game);
  if (known) return known;

  const outcome = outcomeForUser(game) ?? undefined;
  if (!outcome && game.source !== "pgn") return undefined;

  const opponents = [
    game.userSide !== "white" && game.white.name,
    game.userSide !== "black" && game.black.name,
  ].filter(Boolean);
  const entry = {
    game,
    outcome,
    date: toLocalDate(game.endedAt),
    text: simplify(`${opponents.join(" ")} ${game.opening?.family ?? ""}`),
  };
  entries.set(game, entry);
  return entry;
};

const toLocalDate = (isoDate: string): string => {
  const date = new Date(isoDate);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const isInTab = (timeClass: TimeClass, tab: TimeClassTab): boolean =>
  tab === "all" || timeClass === tab;

const countOutcomes = (items: Entry[]): Record<GameOutcome, number> => {
  const count = (outcome: GameOutcome) =>
    items.filter((item) => item.outcome === outcome).length;
  return { win: count("win"), draw: count("draw"), loss: count("loss") };
};

/** Ignores capitals, accents, apostrophes and hyphens. */
const simplify = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’:]/g, "")
    .toLowerCase()
    .replace(/-/g, " ")
    .trim();
