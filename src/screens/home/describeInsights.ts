import { routes } from "@/config/routes";
import type { Finding, MoveInGame } from "@/lib/stats";
import type { InsightCardProps } from "@/ui";
import { nameMistakes, opponentOf, readBetterMove } from "../habit";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export type InsightView = Pick<
  InsightCardProps,
  "count" | "countLabel" | "title" | "all"
> & {
  id: Finding["kind"];
  /** Every case, starting with the one to show first. */
  moves: MoveInGame[];
};

export const describeFinding = (finding: Finding): InsightView => ({
  id: finding.kind,
  count: finding.count,
  ...describeHabit(finding),
  moves: startWith(finding.moves, finding.example),
  all: {
    label: `See all ${nameMistakes(finding)}`,
    href: routes.habit(finding.kind),
  },
});

const describeHabit = (
  finding: Finding
): Pick<InsightCardProps, "countLabel" | "title"> => {
  const { of } = finding;
  switch (finding.kind) {
    case "missed-chances":
      return {
        countLabel: `of ${of} chances missed`,
        title: "Your opponents slip, and you often let them off.",
      };
    case "rushed":
      return {
        countLabel: `of ${of} blunders in under ${finding.seconds} ${
          finding.seconds === 1 ? "second" : "seconds"
        }`,
        title: "You rush with time to spare.",
      };
    case "while-ahead":
      return {
        countLabel: `of ${of} blunders while ahead`,
        title: "You slip most when you’re better.",
      };
    case "piece": {
      const { piece } = finding;
      return {
        countLabel: `of ${of} blunders with a ${piece}`,
        title: `Your ${piece} moves go wrong ${describeTimes(
          finding.rate / finding.otherRate
        )} as the rest.`,
      };
    }
    case "one-after-another":
      return {
        countLabel: `of ${of} blunders right after another`,
        title: "One slip often brings the next.",
      };
    case "short-of-time":
      return {
        countLabel: `of ${of} blunders short of time`,
        title: "You blunder when the clock runs low.",
      };
  }
};

const describeTimes = (ratio: number): string => {
  if (ratio >= 2.75) return `${Math.round(ratio)} times as often`;
  if (ratio >= 1.9) return "twice as often";
  return `${Math.round(ratio * 10) / 10} times as often`;
};

const startWith = (moves: MoveInGame[], first?: MoveInGame): MoveInGame[] =>
  first ? [first, ...moves.filter((move) => !isSame(move, first))] : moves;

const isSame = (a: MoveInGame, b: MoveInGame) =>
  a.game.id === b.game.id && a.ply === b.ply;

/** Reads the board, so do it for one move at a time. */
export const describeExample = (
  example: MoveInGame
): NonNullable<InsightCardProps["example"]> => {
  const { game, ply, fen, move } = example;
  return {
    fen,
    side: game.userSide ?? "white",
    better: readBetterMove(example),
    played: move,
    opponent: opponentOf(game).name,
    moveNumber: example.moveNumber,
    href: routes.game(game.id, ply),
  };
};
