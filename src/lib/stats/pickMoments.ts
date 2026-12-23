import type { GameId } from "@/core";
import { getTimeControl } from "./clock";
import type { MoveInGame } from "./findings";
import { getDrop, getStanding } from "./measureGame";

/** At most this many for one thing to work on. Fewer when fewer are worth it. */
export const MOST_MOMENTS = 10;
/** Less than this teaches little. A few of them are better than nothing. */
const WORTH_IT = 0.2;
const FEWEST = 3;

/** The moves someone has found already, each from `getMomentId`. */
export type SolvedMoments = ReadonlySet<string>;

export const getMomentId = ({
  game,
  ply,
}: {
  game: { id: GameId };
  ply: number;
}) => `${game.id} ${ply}`;

/** Without a better move there is nothing to find. */
export const canPractise = ({ bestMove, fault }: MoveInGame) =>
  bestMove !== undefined && fault !== undefined;

/** A drop of this much decides a game. More than that teaches no more. */
const DECISIVE_DROP = 50;
const RECENT_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

/**
 * The few moves that teach the most, the best one first. A statistic counts
 * every move, but nobody can practise a hundred of them.
 *
 * A move is worth more when it decided the game, when what went wrong can be
 * seen on the board, when the opponent used it, when there was time to think,
 * when it is recent and when it happened more than once. Moves found before
 * wait until there is nothing else. No two come from one game, and different
 * kinds of mistakes take turns, as far as the moves allow.
 * There can be fewer than `count`: weak examples only fill up a very short set.
 */
export const pickMoments = (
  moves: MoveInGame[],
  {
    solved = new Set(),
    avoid = new Set(),
    count = MOST_MOMENTS,
  }: {
    solved?: SolvedMoments;
    /** Games shown elsewhere on the same screen. */
    avoid?: ReadonlySet<GameId>;
    count?: number;
  } = {}
): MoveInGame[] => {
  const usable = moves.filter(canPractise);
  const newest = Math.max(
    ...usable.map(({ game }) => Date.parse(game.endedAt))
  );
  let left = groupByPosition(usable).map((same) => {
    const isSolved = same.some((move) => solved.has(getMomentId(move)));
    const [best] = same
      .map((move) => ({ move, worth: getWorth(move, newest) }))
      .sort((a, b) => b.worth - a.worth);
    return {
      move: best.move,
      kind: getKind(best.move),
      isWorthIt: best.worth >= WORTH_IT,
      worth:
        best.worth *
        (1 + 0.3 * Math.min(same.length - 1, 2)) *
        (isSolved ? 0.001 : 1),
    };
  });

  const picked: MoveInGame[] = [];
  const games = new Set(avoid);
  const kinds = new Map<string, number>();
  while (picked.length < count && left.length) {
    if (picked.length >= FEWEST)
      left = left.filter(({ isWorthIt }) => isWorthIt);
    if (!left.length) break;
    const worthNow = ({ move, kind, worth }: (typeof left)[number]) =>
      worth *
      (games.has(move.game.id) ? 0.1 : 1) *
      0.75 ** (kinds.get(kind) ?? 0);
    const next = left.reduce((best, item) =>
      worthNow(item) > worthNow(best) ? item : best
    );
    picked.push(next.move);
    games.add(next.move.game.id);
    kinds.set(next.kind, (kinds.get(next.kind) ?? 0) + 1);
    left = left.filter((item) => item !== next);
  }
  return picked;
};

const getWorth = (move: MoveInGame, newest: number): number => {
  const { game, secondsLeft, wasPunished } = move;
  const impact = Math.min(getDrop(move), DECISIVE_DROP) / DECISIVE_DROP;
  // Still better afterwards: it cost little that matters.
  const isHarmless = getStanding(move.winChanceAfter) === "better";
  const start = getTimeControl(game.timeControl)?.start ?? 0;
  const wasHurried = secondsLeft !== undefined && secondsLeft < start / 10;
  const days = (newest - Date.parse(game.endedAt)) / DAY || 0;
  return (
    impact *
    getClearness(move) *
    (isHarmless ? 0.5 : 1) *
    // What the opponent missed too was hard to see.
    (wasPunished === false ? 0.75 : 1) *
    (wasHurried ? 0.5 : 1) *
    (0.7 + 0.3 * 0.5 ** (days / RECENT_DAYS))
  );
};

/** How easily the board itself shows what was wrong. */
const getClearness = ({ fault }: MoveInGame): number => {
  const reply = fault?.reply;
  switch (fault?.cause) {
    case "left-something-to-take":
      return reply?.takes?.piece === "pawn" ? 0.7 : 1;
    case "walked-into-tactic":
      return reply?.isCheck ? 0.9 : 0.7;
    case "missed-winning-material":
      return 0.9;
    default:
      return 0.35;
  }
};

const getKind = ({ fault }: MoveInGame): string =>
  [fault?.cause, fault?.reply?.piece, fault?.reply?.takes?.was].join(" ");

/** The same mistake on the same board is one thing to learn. */
const groupByPosition = (moves: MoveInGame[]): MoveInGame[][] => {
  const groups = new Map<string, MoveInGame[]>();
  for (const move of moves) {
    // Without the move counters at the end.
    const key = move.fen.split(" ").slice(0, 4).join(" ");
    groups.set(key, [...(groups.get(key) ?? []), move]);
  }
  return [...groups.values()];
};
