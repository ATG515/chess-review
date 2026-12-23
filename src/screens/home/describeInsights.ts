import { Chess } from "chess.js";
import { routes } from "@/config/routes";
import type { GameRecord } from "@/core";
import { type Finding, type MoveInGame } from "@/lib/stats";
import type { InsightCardProps, Square } from "@/ui";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export type InsightView = InsightCardProps & { id: Finding["kind"] };

export const describeFinding = (finding: Finding): InsightView => ({
  id: finding.kind,
  count: finding.count,
  ...describeHabit(finding),
  example: finding.example && describeExample(finding.example),
});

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
      const { piece } = finding;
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
