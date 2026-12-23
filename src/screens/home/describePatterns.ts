import type { ComponentProps } from "react";
import type { TimeClass } from "@/core";
import type {
  BlunderCause,
  GameFlow,
  GameMeasures,
  HomePatterns,
} from "@/lib/stats";
import type { GameFlowCardProps, LastGamesCard, Stage } from "@/ui";
import { routes } from "@/config/routes";

/** Everything here only puts numbers from `src/lib/stats` into words. */

const STANDINGS = {
  better: { label: "Better", tone: "win" },
  level: { label: "Level", tone: "draw" },
  worse: { label: "Worse", tone: "loss" },
  "over-early": { label: "Over early", shortLabel: "Early", tone: "none" },
  "no-endgame": { label: "No endgame", tone: "none" },
} as const;

export const describeStanding = (
  standing: GameMeasures["afterMove10"] | GameMeasures["intoEndgame"]
) => {
  const { label, tone } = STANDINGS[standing];
  return { label, tone };
};

export const describeLastGames = (
  {
    lastGames,
    movesToPractise,
    ratingStep,
  }: Pick<HomePatterns, "lastGames" | "movesToPractise" | "ratingStep">,
  timeClass: TimeClass
): ComponentProps<typeof LastGamesCard> => {
  const { games } = lastGames;
  const moves = movesToPractise.length;
  return {
    title: `Your last ${games.length} ${timeClass} games`,
    headline: describeSlips(lastGames),
    // A win instead of a loss: what it adds, and what the loss took.
    note:
      ratingStep && lastGames.counts.loss
        ? `Winning one instead of losing it is worth about ${2 * ratingStep} rating points.`
        : undefined,
    games: games.map(({ id, mark }) => ({
      id,
      mark: mark === "never-ahead" ? "none" : mark,
    })),
    action: moves
      ? {
          label: `Practise ${moves} ${moves === 1 ? "move" : "moves"}`,
          href: routes.practice,
        }
      : undefined,
  };
};

const describeSlips = ({
  counts,
  slipped,
}: HomePatterns["lastGames"]): string => {
  if (counts.draw) {
    return `You let ${slipped} ${slipped === 1 ? "win" : "wins"} slip.`;
  }
  if (counts.loss) {
    return `You lost ${slipped} ${slipped === 1 ? "game" : "games"} you were winning.`;
  }
  return counts.win
    ? "You won every game you were winning."
    : "You were never clearly ahead.";
};

export const describeFlow = (flow: GameFlow): GameFlowCardProps => ({
  ...describeFlowInWords(flow),
  steps: [
    {
      title: "After move 10",
      shortTitle: "Move 10",
      nodes: (["better", "level", "worse", "over-early"] as const).map(
        (id) => ({ id, ...STANDINGS[id], games: flow.afterMove10[id] })
      ),
    },
    {
      title: "Going into the endgame",
      shortTitle: "Endgame",
      nodes: (["better", "no-endgame", "level", "worse"] as const).map(
        (id) => ({ id, ...STANDINGS[id], games: flow.intoEndgame[id] })
      ),
    },
    {
      title: "Result",
      shortTitle: "Result",
      nodes: [
        { id: "win", label: "Won", tone: "win", games: flow.result.win },
        { id: "draw", label: "Drew", tone: "draw", games: flow.result.draw },
        { id: "loss", label: "Lost", tone: "loss", games: flow.result.loss },
      ],
    },
  ],
  links: [flow.toEndgame, flow.toResult],
});

const describeFlowInWords = ({
  levelOrBetter: { games, of },
  lostInMiddlegame: lost,
}: GameFlow) => {
  const start = `You leave the opening level or better in ${games} of ${of} games.`;
  if (!games) return { headline: start, shortHeadline: start };
  return {
    headline: `${start} The middlegame costs you ${
      lost ? `${lost} of them` : "none of them"
    }.`,
    shortHeadline: `The middlegame costs you ${lost || "none"} of ${games} good ${
      games === 1 ? "start" : "starts"
    }.`,
  };
};

const CAUSES: Record<BlunderCause, string> = {
  "left-something-to-take": "Left something to be taken",
  "weakened-position": "Weakened your position",
  "walked-into-tactic": "Walked into a tactic",
  "missed-winning-material": "Missed winning material",
};

const WAYS_IN: Record<GameMeasures["intoEndgame"], string> = {
  better: "You were better",
  level: "It was level",
  worse: "You were worse",
  "no-endgame": "No endgame",
};

export const describeStages = ({
  stages,
  openings,
  middlegameCauses,
  endgames,
}: HomePatterns): Stage[] => {
  const mostCommon = Math.max(1, ...middlegameCauses.map(({ count }) => count));
  const about = (id: keyof typeof stages) => ({
    id,
    blunders: stages[id].blunders,
    isWeakest: stages[id].tag === "work-here",
    href: routes.stage(id),
  });
  return [
    {
      ...about("opening"),
      title: "Opening",
      stats: {
        title: "Games won, by opening",
        rows: openings.map(({ opening, side, won, games }) => ({
          label: opening,
          detail: side === "white" ? "as White" : "as Black",
          value: `${won} of ${games}`,
        })),
        empty: "You haven’t played the same opening twice yet.",
      },
    },
    {
      ...about("middlegame"),
      title: "Middlegame",
      stats: {
        title: "What went wrong",
        rows: middlegameCauses.map(({ cause, count }) => ({
          label: CAUSES[cause],
          value: String(count),
          share: count / mostCommon,
        })),
      },
    },
    {
      ...about("endgame"),
      title: "Endgame",
      stats: {
        title: "Games won, by how you got there",
        rows: endgames.map(({ intoEndgame, won, games }) => ({
          label: WAYS_IN[intoEndgame],
          value: `${won} of ${games}`,
        })),
      },
    },
  ];
};
