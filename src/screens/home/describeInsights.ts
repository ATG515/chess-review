import { Chess } from "chess.js";
import type { ComponentProps } from "react";
import { routes } from "@/config/routes";
import type { GameId, GameRecord } from "@/core";
import {
  type Condition,
  type ConditionId,
  type Finding,
  type Form,
  isClearDifference,
  type MovedPiece,
  type MoveInGame,
} from "@/lib/stats";
import type { ConditionsCard, FormCard, InsightCardProps, Square } from "@/ui";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export type InsightView = InsightCardProps & { id: Finding["kind"] };

export const describeFinding = (finding: Finding): InsightView => ({
  id: finding.kind,
  count: finding.count,
  ...describeHabit(finding),
  example: finding.example && describeExample(finding.example),
});

const PIECES: Record<MovedPiece, string> = {
  pawn: "pawn",
  knight: "knight",
  bishop: "bishop",
  rook: "rook",
  queen: "queen",
  king: "king",
};

const describeHabit = (
  finding: Finding
): Pick<InsightCardProps, "countLabel" | "title" | "advice"> => {
  const { of } = finding;
  switch (finding.kind) {
    case "missed-chances":
      return {
        countLabel: `of ${of} chances missed`,
        title: "Your opponents slip, and you often let them off.",
        advice:
          "When they move, look at what it left behind before you go on with your plan.",
      };
    case "rushed":
      return {
        countLabel: `of ${of} blunders in under ${finding.seconds} ${
          finding.seconds === 1 ? "second" : "seconds"
        }`,
        title: "You rush with time to spare.",
        advice:
          "More than half your time was left on each of them. Look once more before you move.",
      };
    case "while-ahead":
      return {
        countLabel: `of ${of} blunders while ahead`,
        title: "You slip most when you’re better.",
        advice:
          "When you’re ahead, look for their threat before your next move.",
      };
    case "piece": {
      const piece = PIECES[finding.piece];
      return {
        countLabel: `of ${of} blunders with a ${piece}`,
        title: `Your ${piece} moves go wrong ${describeTimes(
          finding.rate / finding.otherRate
        )} as the rest.`,
        advice: `Before you move a ${piece}, check what it was guarding and what can attack it next.`,
      };
    }
    case "one-after-another":
      return {
        countLabel: `of ${of} blunders right after another`,
        title: "One slip often brings the next.",
        advice:
          "After a mistake, look at the board as if you had just sat down to it.",
      };
    case "short-of-time":
      return {
        countLabel: `of ${of} blunders short of time`,
        title: "You blunder when the clock runs low.",
        advice: "Play the easy moves faster, to have time for the hard ones.",
      };
  }
};

const describeTimes = (ratio: number): string => {
  if (ratio >= 2.75) return `${Math.round(ratio)} times as often`;
  if (ratio >= 1.9) return "twice as often";
  return `${Math.round(ratio * 10) / 10} times as often`;
};

const describeExample = ({
  game,
  ply,
  moveNumber,
  fen,
  move,
  bestMove,
}: MoveInGame): InsightCardProps["example"] => {
  const better = bestMove && readMove(fen, bestMove);
  if (!better) return undefined;
  return {
    fen,
    side: game.userSide ?? "white",
    better,
    played: move,
    source: `Against ${opponentOf(game).name}, move ${moveNumber}`,
    href: routes.game(game.id, ply),
  };
};

const readMove = (fen: string, uci: string) => {
  try {
    const { san, from, to } = new Chess(fen).move(uci);
    return { move: san, from: from as Square, to: to as Square };
  } catch {
    return undefined;
  }
};

const opponentOf = (game: GameRecord) =>
  game.userSide === "black" ? game.white : game.black;

const RESULTS = { win: "won", draw: "drew", loss: "lost" } as const;

export const describeForm = (
  { games, inWins, inLosses, trend }: Form,
  records: ReadonlyMap<GameId, GameRecord>
): ComponentProps<typeof FormCard> => {
  return {
    ...describeTrend(trend),
    games: games.map(({ id, accuracy, outcome }) => {
      const game = records.get(id);
      const opponent = game ? ` against ${opponentOf(game).name}` : "";
      return {
        id,
        href: routes.game(id),
        accuracy,
        result: outcome,
        label: `${Math.round(accuracy)}%, ${RESULTS[outcome]}${opponent}`,
      };
    }),
    averages: trend && {
      now: trend.now.accuracy,
      before: trend.before.accuracy,
    },
    facts: [
      ...(inWins === undefined
        ? []
        : [
            { label: "Accuracy when you win", value: `${Math.round(inWins)}%` },
          ]),
      ...(inLosses === undefined
        ? []
        : [
            {
              label: "Accuracy when you lose",
              value: `${Math.round(inLosses)}%`,
            },
          ]),
      ...(!trend
        ? []
        : [
            {
              label: "Blunders a game lately",
              value: trend.now.blunders.toFixed(1),
            },
          ]),
    ],
  };
};

const describeTrend = (trend: Form["trend"]) => {
  if (!trend) {
    return {
      headline: "How well you played, game by game.",
      body: "After 20 games, you see here if you’re improving.",
    };
  }
  const { now, before } = trend;
  const fewer = before.blunders - now.blunders;
  const better = now.accuracy - before.accuracy;
  const body = `${now.blunders.toFixed(1)} blunders a game in your last 10, and ${before.blunders.toFixed(1)} in the 10 before.`;
  if (fewer >= 0.5) return { headline: "You blunder less than you did.", body };
  if (fewer <= -0.5) {
    return { headline: "You blunder more than you did.", body };
  }
  const accuracy = `${Math.round(now.accuracy)}% accuracy in your last 10 games, and ${Math.round(before.accuracy)}% in the 10 before.`;
  if (better >= 2) {
    return {
      headline: "You play more accurately than you did.",
      body: accuracy,
    };
  }
  if (better <= -2) {
    return {
      headline: "You play less accurately than you did.",
      body: accuracy,
    };
  }
  return { headline: "You play about as well as you did.", body: accuracy };
};

const CONDITIONS: Record<
  ConditionId,
  { rows: [string, string]; firstWins: string; secondWins: string }
> = {
  colour: {
    rows: ["As White", "As Black"],
    firstWins: "You win more as White.",
    secondWins: "You win more as Black.",
  },
  "time-of-day": {
    rows: ["Before 9 pm", "After 9 pm"],
    firstWins: "You win more before 9 pm.",
    secondWins: "You win more after 9 pm.",
  },
  sitting: {
    rows: ["First two games in a row", "Later games in a row"],
    firstWins: "You win more in your first two games.",
    secondWins: "You win more once you’ve warmed up.",
  },
  "last-result": {
    rows: ["Right after a win", "Right after a loss"],
    firstWins: "You win less right after a loss.",
    secondWins: "You win more right after a loss.",
  },
};

const shareOf = ({ won, games }: Condition["first"]) => won / games;

export const describeConditions = (
  conditions: Condition[]
): ComponentProps<typeof ConditionsCard> | undefined => {
  if (!conditions.length) return undefined;
  const clearest = conditions
    .filter(isClearDifference)
    .sort((a, b) => gapOf(b) - gapOf(a))[0];
  const words = clearest && CONDITIONS[clearest.id];
  return {
    headline: !words
      ? "You win about as often in any setting."
      : shareOf(clearest.first) > shareOf(clearest.second)
        ? words.firstWins
        : words.secondWins,
    pairs: conditions.map(({ id, first, second }) => {
      const [one, two] = CONDITIONS[id].rows;
      return {
        id,
        isClear: id === clearest?.id,
        rows: [
          { label: one, ...first },
          { label: two, ...second },
        ],
      };
    }),
  };
};

const gapOf = ({ first, second }: Condition) =>
  Math.abs(shareOf(first) - shareOf(second));
