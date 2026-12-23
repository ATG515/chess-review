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
  GameFlowCardProps,
  GamesSoFarCard,
  LastGamesCard,
  RatingEntry,
  ReadingCard,
  Stage,
} from "@/ui";
import { routes } from "@/config/routes";
import type { GameChecksState } from "../game-checks";
import { SITES } from "../sites";
import {
  describeFlow,
  describeLastGames,
  describeStages,
} from "./describePatterns";
import { describeFinding, type InsightView } from "./describeInsights";
import { describeRatings } from "./describeRatings";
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
} & (
  | { kind: "reading"; card: ComponentProps<typeof ReadingCard> }
  | { kind: "stopped"; title: string; body: string; retryAt?: number }
  | { kind: "too-few"; card: ComponentProps<typeof GamesSoFarCard> }
  | {
      kind: "patterns";
      last: ComponentProps<typeof LastGamesCard>;
      insights: InsightView[];
      flow: GameFlowCardProps;
      stages: Stage[];
    }
);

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
    flow: describeFlow(stats.flow),
    stages: describeStages(stats),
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
