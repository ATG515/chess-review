import { routes } from "@/config/routes";
import { outcomeForUser } from "@/core";
import type { Finding, HabitKind, MoveInGame } from "@/lib/stats";
import type { MoveCardProps } from "@/ui";
import { describeDate } from "../game-words";
import { opponentOf, readBetterMove } from "./readMove";

/** Everything here only puts numbers from `src/lib/stats` into words. */

export interface HabitView {
  headline: { first: string; second: string };
  /** "Costliest first." */
  note: string;
  /** Missing when no better move is known for any of them. */
  practise?: { label: string; href: string };
}

const KINDS: Record<HabitKind, true> = {
  "missed-chances": true,
  rushed: true,
  "while-ahead": true,
  piece: true,
  "one-after-another": true,
  "short-of-time": true,
};

/** An address can hold anything. */
export const isHabit = (value: unknown): value is HabitKind =>
  typeof value === "string" && Object.hasOwn(KINDS, value);

/** "20 missed chances", or "Missed chances" without the count. */
export const nameMistakes = (finding: Finding, withCount = true): string => {
  const { kind, count } = finding;
  const isOne = withCount && count === 1;
  const name =
    kind === "missed-chances"
      ? `missed ${isOne ? "chance" : "chances"}`
      : `${kind === "piece" ? `${finding.piece} ` : ""}${isOne ? "blunder" : "blunders"}`;
  return withCount
    ? `${count} ${name}`
    : name.charAt(0).toUpperCase() + name.slice(1);
};

export const describeHabit = (finding: Finding): HabitView => {
  const { kind, moves } = finding;
  const games = new Set(moves.map(({ game }) => game.id)).size;
  const known = moves.filter(({ bestMove }) => bestMove).length;
  return {
    headline: {
      first: `${nameMistakes(finding)}${CIRCUMSTANCE[kind]}`,
      second: games === 1 ? "in one game." : `in ${games} games.`,
    },
    note: "The costliest come first. Open one to see it in the game.",
    practise: known
      ? {
          label: known === 1 ? "Practise this move" : `Practise all ${known}`,
          href: routes.practiceHabit(kind),
        }
      : undefined,
  };
};

const CIRCUMSTANCE: Record<HabitKind, string> = {
  "missed-chances": "",
  rushed: " in a hurry",
  "while-ahead": " while ahead",
  piece: "",
  "one-after-another": " right after another",
  "short-of-time": " short of time",
};

export const getMoveId = ({ game, ply }: MoveInGame) => `${game.id} ${ply}`;

/** Which game, which move, and what was better. */
export const describeMove = (
  move: MoveInGame,
  habit: HabitKind,
  now: Date
): Omit<MoveCardProps, "onOpen"> => {
  const { game, ply, moveNumber } = move;
  return {
    fen: move.fen,
    side: game.userSide ?? "white",
    played: move.move,
    better: readBetterMove(move),
    opponent: opponentOf(game).name,
    source: `Move ${moveNumber}, ${describeDate(game.endedAt, now)}`,
    // Only games with a result are counted.
    result: outcomeForUser(game) ?? "draw",
    href: routes.game(game.id, ply, habit),
  };
};
