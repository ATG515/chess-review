import {
  type GameId,
  type GameOutcome,
  type GameRecord,
  outcomeForUser,
  type Side,
  type TimeClass,
} from "@/core";
import { routes } from "@/config/routes";
import type { LinkedAccount } from "@/lib/progress";
import { getMyGames, type TimeClassTab } from "@/lib/stats";
import { describeDate, describeDay, describeTime } from "../game-words";
import { nameAmong } from "../sites";
import type { Filters } from "./filters";

/** One row, in the words the screen shows. */
export interface GameView {
  id: GameId;
  href: string;
  fen: string;
  side: Side;
  result?: GameOutcome;
  accuracy?: number;
  opponent: string;
  opponentRating?: number;
  isComputer: boolean;
  /** False for a game between other people: there is no accuracy to find. */
  canCheck: boolean;
  opening?: string;
  /** Which account played it, when the list is of several. */
  account?: string;
  timeControl: string;
  moves: number;
  when: string;
}

export interface GroupView {
  title: string;
  note: string;
  games: GameView[];
}

export type EmptyView = {
  title: string;
  accent: string;
  body: string;
  action: { label: string } & ({ filters: Filters } | { href: string });
};

export interface MyGamesView {
  tabs: { value: TimeClassTab; label: string; count: number }[];
  /** The month shown, or "all". */
  month: string;
  monthLabel: string;
  shortMonthLabel: string;
  months: { value: string; label: string }[];
  form: {
    won: number;
    drawn: number;
    lost: number;
    /** Oldest first. */
    recent: GameOutcome[];
  };
  /** Shown instead of the form when this tab has no games. */
  rating?: { value: number; label: string; lastPlayed?: string };
  groups: GroupView[];
  empty?: EmptyView;
}

export interface MyGamesInput {
  games: GameRecord[];
  /** Missing for games that aren't checked. */
  accuracies: ReadonlyMap<GameId, number>;
  /** Whose games these are. */
  accounts: LinkedAccount[];
  filters: Filters;
  /** While the engine is going through the newest games. */
  checking?: { checked: number; toCheck: number };
  loadingOlder?: boolean;
  now: Date;
}

const TAB_NAMES: Record<TimeClassTab, string> = {
  all: "All",
  blitz: "Blitz",
  bullet: "Bullet",
  rapid: "Rapid",
};

const TIME_CLASSES: Record<TimeClass, string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapid",
  classical: "Long",
  daily: "Daily",
  untimed: "No clock",
};

const OUTCOMES: Record<GameOutcome, string> = {
  win: "won",
  draw: "drawn",
  loss: "lost",
};

const DOTS = 10;

export const describeMyGames = ({
  games,
  accuracies,
  accounts,
  filters,
  checking,
  loadingOlder,
  now,
}: MyGamesInput): MyGamesView => {
  const { tab, outcome, search } = filters;
  const { months } = getMyGames(games, { tab: "all" });
  const month = filters.month ?? "all";
  const found = getMyGames(games, filters);
  // The same tab and month with nothing narrowed, for the dots and the count.
  const shown = getMyGames(games, { tab, month: filters.month }).days.flatMap(
    (day) => day.games
  );

  const toView = (game: GameRecord, when: string) => ({
    ...describeGame(game, when, accuracies.get(game.id)),
    ...(accounts.length > 1 &&
      game.account && { account: nameAmong(game.account, accounts) }),
  });
  const { opening, count } = found.matches;

  const groups: GroupView[] =
    opening && count
      ? [
          {
            title: opening,
            note: `${countGames(count)}${outcome ? ` ${OUTCOMES[outcome]}` : ""}`,
            games: found.days.flatMap((day) =>
              day.games.map((game) =>
                toView(game, capital(describeDay(game.endedAt, now)))
              )
            ),
          },
        ]
      : found.days.map((day) => ({
          title: capital(describeDay(day.games[0].endedAt, now)),
          note: countGames(day.games.length),
          games: day.games.map((game) =>
            toView(game, describeTime(game.endedAt))
          ),
        }));

  if (groups[0] && checking && !search && !outcome) {
    groups[0].note = `${checking.checked} of ${checking.toCheck} checked`;
  } else if (groups[0] && loadingOlder) {
    groups[0].note = "Getting your older games";
  }

  return {
    tabs: (["all", "blitz", "bullet", "rapid"] as const).map((value) => ({
      value,
      label: TAB_NAMES[value],
      count: found.tabs[value],
    })),
    month,
    monthLabel: nameMonth(month, "long"),
    shortMonthLabel: nameMonth(month, "short"),
    months: ["all", ...months].map((value) => ({
      value,
      label: nameMonth(value, "long"),
    })),
    form: {
      won: found.totals.win,
      drawn: found.totals.draw,
      lost: found.totals.loss,
      recent: shown
        .slice(0, DOTS)
        .flatMap((game) => outcomeForUser(game) ?? [])
        .reverse(),
    },
    rating: shown.length ? undefined : describeRating(tab, accounts, now),
    groups,
    empty: count
      ? undefined
      : describeEmpty(filters, month, found.tabs, shown.length > 0),
  };
};

const RECENT = 5;

/** The first few of these games, for a short list on another screen. */
export const describeRecentGames = (
  games: GameRecord[],
  measures: ReadonlyMap<GameId, { accuracy: number }>,
  accounts: LinkedAccount[],
  now: Date
): GameView[] =>
  games.slice(0, RECENT).map((game) => ({
    ...describeGame(
      game,
      capital(describeDay(game.endedAt, now)),
      measures.get(game.id)?.accuracy
    ),
    ...(accounts.length > 1 &&
      game.account && { account: nameAmong(game.account, accounts) }),
  }));

const describeGame = (
  game: GameRecord,
  when: string,
  accuracy?: number
): GameView => {
  const side = game.userSide ?? "white";
  const opponent = side === "white" ? game.black : game.white;
  return {
    id: game.id,
    href: routes.game(game.id),
    fen: game.finalFen,
    side,
    result: outcomeForUser(game) ?? undefined,
    accuracy,
    opponent: game.computer
      ? "Computer"
      : game.userSide
        ? opponent.name
        : `${game.white.name} vs. ${game.black.name}`,
    opponentRating: game.userSide
      ? (game.computer?.approximateRating ?? opponent.rating)
      : undefined,
    isComputer: game.source === "computer",
    canCheck: game.userSide !== null,
    opening: game.opening?.family,
    timeControl: TIME_CLASSES[game.timeClass],
    moves: Math.ceil(game.moves.length / 2),
    when,
  };
};

const describeRating = (
  tab: TimeClassTab,
  accounts: LinkedAccount[],
  now: Date
): MyGamesView["rating"] => {
  if (tab === "all") return undefined;
  const account = accounts.find(({ profile }) => profile?.ratings[tab]);
  const found = account?.profile?.ratings[tab];
  if (!account || !found) return undefined;
  const { rating, lastPlayedAt } = found;
  const year = lastPlayedAt && new Date(lastPlayedAt).getFullYear();
  return {
    value: rating,
    label:
      accounts.length > 1
        ? `${tab} rating · ${nameAmong(account, accounts)}`
        : `${tab} rating`,
    lastPlayed: lastPlayedAt
      ? year === now.getFullYear()
        ? `Last played on ${describeDate(lastPlayedAt, now)}`
        : `Last played in ${year}`
      : undefined,
  };
};

const describeEmpty = (
  filters: Filters,
  month: string,
  tabs: Record<TimeClassTab, number>,
  hasGames: boolean
): EmptyView => {
  const { tab, outcome, search } = filters;
  const when = month === "all" ? "yet." : "this month.";

  if (hasGames && search) {
    return {
      title: outcome ? `No games ${OUTCOMES[outcome]} with` : "No games with",
      accent: `${search}.`,
      body: filters.month
        ? "Check the spelling, or pick another month."
        : "Check the spelling.",
      action: outcome
        ? {
            label: "Clear filters",
            filters: { ...filters, search: undefined, outcome: undefined },
          }
        : { label: "Clear search", filters: { ...filters, search: undefined } },
    };
  }
  if (hasGames && outcome) {
    return {
      title: `No games ${OUTCOMES[outcome]}`,
      accent: when,
      body: "The other results are still here.",
      action: {
        label: "Show all games",
        filters: { ...filters, outcome: undefined },
      },
    };
  }
  const other = (["blitz", "rapid", "bullet"] as const).find(
    (option) => tabs[option]
  );
  if (tab !== "all" && tabs.all) {
    return {
      title: `No ${tab} games`,
      accent: when,
      body: filters.month
        ? "Pick another month, or look at your other games."
        : "Your other games are still here.",
      action: {
        label: other ? `See ${other} games` : "See all games",
        filters: { tab: other ?? "all", month: filters.month },
      },
    };
  }
  return {
    title: "No games",
    accent: when,
    body: "Play one here or on your chess site, or paste one.",
    action: { label: "Play the computer", href: routes.play },
  };
};

const countGames = (count: number) =>
  `${count} ${count === 1 ? "game" : "games"}`;

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

const nameMonth = (month: string, length: "long" | "short"): string => {
  if (month === "all") return "All months";
  const [year, number] = month.split("-").map(Number);
  const name = new Date(year, number - 1).toLocaleDateString("en-GB", {
    month: length,
  });
  // Some browsers write "Sept".
  return `${length === "short" ? name.slice(0, 3) : name} ${year}`;
};
