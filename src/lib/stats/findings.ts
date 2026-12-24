import type { GameId, GameRecord } from "@/core";
import { getTimeControl } from "./clock";
import type { CheckedGame } from "./home";
import { pickMoments, type SolvedMoments } from "./pickMoments";
import { getDrop, type MeasuredMove, type MovedPiece } from "./measureGame";

/** A move to show as an example, with the game it comes from. */
export interface MoveInGame extends MeasuredMove {
  game: GameRecord;
}

/**
 * A habit that costs the player games. `count` out of `of` is always counted,
 * never estimated. The wording belongs to the screen.
 */
export type Finding = {
  count: number;
  of: number;
  /** All `count` of them, the costliest first. */
  moves: MoveInGame[];
  /** The few that teach the most, from other games than the other findings'. */
  picked: MoveInGame[];
} & (
  | /** The opponent blundered, and the reply was a miss, a mistake or a blunder. */
    { kind: "missed-chances" }
    /** Blunders played quickly, with more than half the time left. */
  | { kind: "rushed"; seconds: number }
  /** Blunders made in a better position. */
  | { kind: "while-ahead" }
  /** Blunders made with one piece, which goes wrong more than the others. */
  | { kind: "piece"; piece: MovedPiece; rate: number; otherRate: number }
  /** Blunders that came soon after another one. */
  | { kind: "one-after-another" }
  /** Blunders in the last tenth of the time. */
  | { kind: "short-of-time" }
);

type Found = (Finding extends infer Each
  ? Each extends Finding
    ? Omit<Each, "picked">
    : never
  : never) & {
  /** How far past its cut-off it is. 1 is only just worth saying. */
  strength: number;
};

export type HabitKind = Finding["kind"];

const FINDINGS_SHOWN = 3;
const BLUNDERS_NEEDED = 10;
const CHANCES_NEEDED = 10;
const AHEAD = 60;
/** One second for each minute on the clock is quick: 10 in a 10-minute game. */
const QUICK_SHARE = 1 / 60;
const SOON = 3;

const PIECES: MovedPiece[] = [
  "pawn",
  "knight",
  "bishop",
  "rook",
  "queen",
  "king",
];

/** `checked` is one time class. The strongest findings come first. */
export const getFindings = (
  checked: CheckedGame[],
  solved?: SolvedMoments
): Finding[] => {
  const moves = checked.flatMap(({ game, measures }) =>
    measures.moves.map((move): MoveInGame => ({ ...move, game }))
  );
  const blunders = moves.filter(isBlunder);
  const found = [
    findMissedChances(moves),
    ...(blunders.length < BLUNDERS_NEEDED
      ? []
      : [
          findRushed(blunders),
          findWhileAhead(blunders),
          findPiece(moves),
          findOneAfterAnother(checked),
          findShortOfTime(moves),
        ]),
  ]
    .filter((finding): finding is Found => finding !== undefined)
    .filter(({ strength }) => strength >= 1)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, FINDINGS_SHOWN);

  const used = new Set<GameId>();
  return found.map((finding) => {
    const moves = [...finding.moves].sort((a, b) => getDrop(b) - getDrop(a));
    const picked = pickMoments(finding.moves, { solved, avoid: used });
    for (const { game } of picked) used.add(game.id);
    return { ...finding, moves, picked } as Finding;
  });
};

const isBlunder = ({ quality }: MeasuredMove) => quality === "blunder";

const getRate = (moves: MeasuredMove[]) =>
  moves.length ? moves.filter(isBlunder).length / moves.length : 0;

const findMissedChances = (moves: MoveInGame[]): Found | undefined => {
  const chances = moves.filter(({ isAfterBlunder }) => isAfterBlunder);
  if (chances.length < CHANCES_NEEDED) return undefined;
  const missed = chances.filter(
    ({ quality }) =>
      quality === "blunder" || quality === "mistake" || quality === "miss"
  );
  return {
    kind: "missed-chances",
    count: missed.length,
    of: chances.length,
    strength: missed.length / chances.length / 0.25,
    moves: missed,
  };
};

/** Only the time control played most, so one number of seconds fits all. */
const findRushed = (blunders: MoveInGame[]): Found | undefined => {
  const timed = blunders.filter(({ seconds }) => seconds !== undefined);
  const starts = timed.map(
    ({ game }) => getTimeControl(game.timeControl)?.start ?? 0
  );
  const start = getMostCommon(starts);
  if (!start) return undefined;
  const same = timed.filter((_, index) => starts[index] === start);
  if (same.length < BLUNDERS_NEEDED) return undefined;

  const seconds = Math.max(1, Math.round(start * QUICK_SHARE));
  const rushed = same.filter(
    (move) =>
      (move.seconds ?? 0) < seconds && (move.secondsLeft ?? 0) > start / 2
  );
  return {
    kind: "rushed",
    seconds,
    count: rushed.length,
    of: same.length,
    strength: rushed.length / same.length / 0.3,
    moves: rushed,
  };
};

const findWhileAhead = (blunders: MoveInGame[]): Found => {
  const ahead = blunders.filter(
    ({ winChanceBefore }) => winChanceBefore >= AHEAD
  );
  return {
    kind: "while-ahead",
    count: ahead.length,
    of: blunders.length,
    strength: ahead.length / blunders.length / 0.5,
    moves: ahead,
  };
};

const findPiece = (moves: MoveInGame[]): Found | undefined => {
  const all = moves.filter(isBlunder).length;
  return PIECES.flatMap((piece): Found[] => {
    const own = moves.filter((move) => move.piece === piece);
    const rate = getRate(own);
    const otherRate = getRate(moves.filter((move) => move.piece !== piece));
    const blunders = own.filter(isBlunder);
    if (own.length < 60 || blunders.length < 8 || !otherRate) return [];
    return [
      {
        kind: "piece",
        piece,
        rate,
        otherRate,
        count: blunders.length,
        of: all,
        strength: rate / otherRate / 1.6,
        moves: blunders,
      },
    ];
  }).sort((a, b) => b.strength - a.strength)[0];
};

const findOneAfterAnother = (checked: CheckedGame[]): Found => {
  let all = 0;
  const followers = checked.flatMap(({ game, measures: { moves } }) =>
    moves.flatMap((move, index): MoveInGame[] => {
      if (!isBlunder(move)) return [];
      all += 1;
      const justBefore = moves.slice(Math.max(0, index - SOON), index);
      return justBefore.some(isBlunder) ? [{ ...move, game }] : [];
    })
  );
  return {
    kind: "one-after-another",
    count: followers.length,
    of: all,
    strength: followers.length / all / 0.28,
    moves: followers,
  };
};

const findShortOfTime = (moves: MoveInGame[]): Found | undefined => {
  const timed = moves.filter(({ secondsLeft }) => secondsLeft !== undefined);
  const isShort = ({ game, secondsLeft = 0 }: MoveInGame) =>
    secondsLeft < (getTimeControl(game.timeControl)?.start ?? 0) / 10;
  const short = timed.filter(isShort);
  const otherRate = getRate(timed.filter((move) => !isShort(move)));
  const blunders = short.filter(isBlunder);
  if (blunders.length < 5) return undefined;
  return {
    kind: "short-of-time",
    count: blunders.length,
    of: timed.filter(isBlunder).length,
    strength: otherRate ? getRate(short) / otherRate / 1.6 : 2,
    moves: blunders,
  };
};

const getMostCommon = (values: number[]): number | undefined => {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};
