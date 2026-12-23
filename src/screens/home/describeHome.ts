import type { ComponentProps } from "react";
import {
  type ChessAccount,
  countsInStatistics,
  type GameId,
  type GameRecord,
  outcomeForUser,
  type PlayerProfile,
} from "@/core";
import {
  GAMES_NEEDED,
  type GameMeasures,
  getHomeStats,
  getRatingHistories,
  type HomeStats,
} from "@/lib/stats";
import type {
  ConditionsCard,
  FormCard,
  GameFlowCardProps,
  GamesSoFarCard,
  LastGamesCard,
  RatingEntry,
  ReadingCard,
  RecentGame,
  Stage,
} from "@/ui";
import { routes } from "@/config/routes";
import type { GameChecksState } from "../game-checks";
import { describeDay, describeEnding, describeTime } from "../game-words";
import { SITES } from "../sites";
import {
  describeFlow,
  describeLastGames,
  describeStages,
  describeStanding,
} from "./describePatterns";
import {
  describeConditions,
  describeFinding,
  describeForm,
  type InsightView,
} from "./describeInsights";
import { capitalise, describeRatings } from "./describeRatings";
import { HEADLINES, type HeadlineWords } from "./headlines";

export interface HomeData {
  username: string;
  site: ChessAccount["site"];
  profileRatings?: PlayerProfile["ratings"];
  /** In any order. */
  games: GameRecord[];
  measures: ReadonlyMap<GameId, GameMeasures>;
  checks: GameChecksState;
  /** Whether the last view was of games being read. */
  wasReading: boolean;
  now: Date;
}

/** Everything Home shows, in words, with nothing left to decide. */
export type HomeView = {
  headline: HeadlineWords;
  ratings: RatingEntry[];
  mainRating: string;
  recent: { title: string; games: RecentGame[] };
} & (
  | { kind: "reading"; card: ComponentProps<typeof ReadingCard> }
  | { kind: "stopped"; title: string; body: string; retryAt?: number }
  | { kind: "too-few"; card: ComponentProps<typeof GamesSoFarCard> }
  | {
      kind: "patterns";
      last: ComponentProps<typeof LastGamesCard>;
      insights: InsightView[];
      form: ComponentProps<typeof FormCard>;
      conditions?: ComponentProps<typeof ConditionsCard>;
      flow: GameFlowCardProps;
      stages: Stage[];
    }
);

const RECENT_GAMES = 4;

export const describeHome = (data: HomeData): HomeView => {
  const { username, profileRatings, games, measures, checks, wasReading, now } =
    data;
  const stats = getHomeStats(games, measures);
  const played = games
    .filter((game) => countsInStatistics(game) && outcomeForUser(game))
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));

  const base = {
    headline: {
      title: `Welcome, ${username}.`,
      accent: "Let’s see how you play.",
    },
    ratings: describeRatings(
      getRatingHistories(games, profileRatings),
      stats.timeClass,
      now
    ),
    mainRating: stats.timeClass,
    recent: {
      title: "Recent games",
      games: played
        .slice(0, RECENT_GAMES)
        .map((game) => describeRecentGame(game, now)),
    },
  };

  if (isReading(stats, checks, played.length, wasReading)) {
    return { ...base, kind: "reading", card: describeReading(checks) };
  }
  if (stats.status === "checking" || (!played.length && hasStopped(checks))) {
    return { ...base, kind: "stopped", ...describeStop(data) };
  }
  if (stats.status === "too-few-games") {
    const latest = played[0];
    return {
      ...base,
      kind: "too-few",
      headline: stats.games
        ? {
            title: `${COUNTS[stats.games]} ${stats.games === 1 ? "game" : "games"} in.`,
            accent: "A good start.",
          }
        : base.headline,
      recent: { ...base.recent, title: "Your games" },
      card: {
        headline: `Play ${stats.gamesToGo} more ${stats.timeClass} ${
          stats.gamesToGo === 1 ? "game" : "games"
        } to see your patterns.`,
        games: stats.games,
        needed: GAMES_NEEDED,
        action: latest && {
          label: "Review your last game",
          href: routes.game(latest.id),
        },
      },
    };
  }
  return {
    ...base,
    kind: "patterns",
    headline: HEADLINES[stats.headline.pattern],
    last: describeLastGames(stats, stats.timeClass),
    insights: stats.findings.map(describeFinding),
    form: describeForm(
      stats.form,
      new Map(games.map((game) => [game.id, game]))
    ),
    conditions: describeConditions(stats.conditions),
    flow: describeFlow(stats.flow),
    stages: describeStages(stats),
    recent: {
      title: "Recent games",
      games: stats.recentGames.map(({ game, measures: found }) => ({
        ...describeRecentGame(game, now),
        stages: {
          afterMove10: describeStanding(found.afterMove10),
          intoEndgame: describeStanding(found.intoEndgame),
        },
      })),
    },
  };
};

const COUNTS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
];

const isRunning = ({ phase }: GameChecksState) =>
  phase === "idle" ||
  phase === "collecting" ||
  phase === "checking" ||
  phase === "finishing";

const hasStopped = ({ phase }: GameChecksState) =>
  phase === "not-answering" || phase === "failed";

/**
 * The patterns wait for a big check to finish, so they don't change under the
 * player's eyes. When only a few games are new, they are added quietly.
 */
const isReading = (
  stats: HomeStats,
  checks: GameChecksState,
  gamesPlayed: number,
  wasReading: boolean
): boolean =>
  isRunning(checks) &&
  (gamesPlayed === 0 ||
    stats.status === "checking" ||
    wasReading ||
    checks.toCheck - checks.checked >= GAMES_NEEDED);

const describeReading = ({ collected, toCheck, checked }: GameChecksState) =>
  toCheck
    ? {
        title: "Reading your games",
        done: checked,
        total: toCheck,
        caption: `of ${toCheck} ${toCheck === 1 ? "game" : "games"}`,
      }
    : {
        title: "Collecting your games",
        done: collected,
        caption: collected === 1 ? "game found" : "games found",
      };

const describeStop = ({ site, checks }: HomeData) => {
  if (checks.phase !== "not-answering") {
    return {
      title: "Your games aren’t checked yet.",
      body: "Something stopped the check. The games already checked are kept.",
    };
  }
  return {
    title: `${SITES[site].name} isn’t answering.`,
    body: "Try again when you like.",
    retryAt: checks.retryAt,
  };
};

const describeRecentGame = (game: GameRecord, now: Date): RecentGame => {
  const opponent = game.userSide === "white" ? game.black : game.white;
  return {
    id: game.id,
    href: routes.game(game.id),
    result: outcomeForUser(game) ?? "draw",
    opponent: opponent.name,
    rating: opponent.rating,
    ending: describeEnding(game),
    played: {
      day: `${capitalise(game.timeClass)}, ${describeDay(game.endedAt, now)}`,
      time: describeTime(game.endedAt),
    },
  };
};
