import type { ComponentProps } from "react";
import {
  countsInStatistics,
  type GameId,
  type GameRecord,
  outcomeForUser,
} from "@/core";
import {
  GAMES_NEEDED,
  type GameMeasures,
  getHomeStats,
  type HomePatterns,
  type HomeStats,
  MOST_IN_PATTERNS,
  type SolvedMoments,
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
import type { LinkedAccount } from "@/lib/progress";
import { describeRecentGames, type GameView } from "../my-games";
import { getPeriod, type Period } from "../period";
import { SITES } from "../sites";
import {
  describeFlow,
  describeLastGames,
  describeStages,
} from "./describePatterns";
import { describeFinding, type InsightView } from "./describeInsights";
import { describeTab, describeWait } from "./describeProgress";
import { describeRatings } from "./describeRatings";
import { HEADLINES, type HeadlineWords } from "./headlines";

export interface HomeData {
  /** Whose games these are. The first one gives the player their name. */
  accounts: LinkedAccount[];
  /** In any order. */
  games: GameRecord[];
  measures: ReadonlyMap<GameId, GameMeasures>;
  /** What the player has found while practising. */
  solved?: SolvedMoments;
  checks: GameChecksState;
  now: Date;
  /** How far back the player wants to look. All games when left out. */
  period?: Period;
  /** A phone pauses the checks when the app is out of sight. */
  isMobile?: boolean;
}

/** Everything Home shows, in words, with nothing left to decide. */
export type HomeView = {
  headline: HeadlineWords;
  ratings: RatingEntry[];
  mainRating: string;
} & (
  | {
      kind: "reading";
      card: ComponentProps<typeof ReadingCard>;
      /** To review meanwhile, the newest first. */
      recent: GameView[];
      /** For the browser's tab. */
      tab: string;
    }
  | { kind: "stopped"; title: string; body: string; retryAt?: number }
  | { kind: "too-few"; card: ComponentProps<typeof GamesSoFarCard> }
  | {
      kind: "patterns";
      last: ComponentProps<typeof LastGamesCard>;
      insights: InsightView[];
      flow: GameFlowCardProps;
      stages: Stage[];
      /** Which games the patterns are from. */
      coverage: string;
    }
);

export const describeHome = (data: HomeData): HomeView => {
  const { accounts, games, measures, solved, checks, now } = data;
  const stats = getHomeStats(games, measures, solved);
  const played = games
    .filter((game) => countsInStatistics(game) && outcomeForUser(game))
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));

  const base = {
    headline: {
      title: `Welcome, ${accounts[0].username}.`,
      accent: "Let’s see how you play.",
    },
    ...describeRatings(accounts, games, stats.timeClass, now),
  };

  if (isReading(stats, checks, played.length)) {
    return {
      ...base,
      kind: "reading",
      card: {
        ...describeReading(checks, games.length),
        wait: describeWait(checks, data.isMobile ?? false),
        action: games.length
          ? { label: "See all games", href: routes.games }
          : undefined,
      },
      recent: describeRecentGames(played, measures, accounts, now),
      tab: describeTab(checks),
    };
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
        action:
          data.period && data.period !== "all"
            ? { label: "Look further back", href: routes.settings }
            : latest && {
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
    coverage: describeCoverage(
      stats.coverage,
      stats.timeClass,
      checks,
      data.period
    ),
  };
};

const describeCoverage = (
  { checked, played, since }: HomePatterns["coverage"],
  timeClass: string,
  checks: GameChecksState,
  period: Period = "all"
): string => {
  const total = Math.min(played, MOST_IN_PATTERNS);
  if (checked < total) {
    const some = `From ${checked} of your ${total} ${total < played ? "newest " : ""}${timeClass} games.`;
    return isRunning(checks)
      ? `${some} The rest are still being checked.`
      : some;
  }
  if (total === played && period !== "all") {
    return `From your ${checked} ${timeClass} games in the ${getPeriod(period).words}.`;
  }
  const month = new Date(since).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  return total < played
    ? `From your newest ${checked} ${timeClass} games, since ${month}.`
    : `From your ${checked} ${timeClass} games, since ${month}.`;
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
  gamesPlayed: number
): boolean => {
  if (!isRunning(checks)) return false;
  if (gamesPlayed === 0 || stats.status === "checking") return true;
  if (checks.phase === "collecting") return true;
  if (stats.status !== "ready") return false;
  // By how many there were, or the patterns would come before the last few.
  if (checks.phase !== "idle" && checks.queued !== undefined) {
    return checks.queued >= GAMES_NEEDED;
  }
  const { checked, played } = stats.coverage;
  return Math.min(played, MOST_IN_PATTERNS) - checked >= GAMES_NEEDED;
};

const describeReading = (
  { phase, collected, toCheck, checked }: GameChecksState,
  saved: number
) =>
  toCheck && phase !== "collecting"
    ? {
        title: "Reading your games",
        done: checked,
        total: toCheck,
        caption: `of ${toCheck} ${toCheck === 1 ? "game" : "games"}`,
      }
    : {
        title: "Collecting your games",
        done: Math.max(collected, saved),
        caption:
          Math.max(collected, saved) === 1 ? "game found" : "games found",
      };

const describeStop = ({ accounts, checks }: HomeData) => {
  if (checks.phase !== "not-answering") {
    return {
      title: "Your games aren’t checked yet.",
      body: "Something stopped the check. The games already checked are kept.",
    };
  }
  return {
    title: `${SITES[checks.stoppedSite ?? accounts[0].site].name} isn’t answering.`,
    body: "Try again when you like.",
    retryAt: checks.retryAt,
  };
};
