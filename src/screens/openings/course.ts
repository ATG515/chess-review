import { Chess } from "chess.js";
import type { Side } from "@/core";
import {
  type CourseLine,
  type CourseMove,
  OPENINGS,
  type OpeningCourse,
  type OpeningId,
  type OpeningLesson,
  type OpeningLines,
  type OpeningPosition,
} from "@/lib/learn";
import type { OpeningProgress } from "@/lib/progress";
import type { Square } from "@/ui";

/** Fewer games than this say little about what people play. */
const MIN_GAMES = 10;

export const splitMoves = (moves: string): string[] =>
  moves.split(" ").filter(Boolean);

/** "3.Bc4" for White, "3…Bc5" for Black. `index` counts all moves from 0. */
export const labelOf = (index: number, san: string) =>
  `${Math.floor(index / 2) + 1}${index % 2 ? "…" : "."}${san}`;

export const sideAt = (index: number): Side => (index % 2 ? "black" : "white");

export const nameOf = (side: Side) => (side === "white" ? "White" : "Black");

export const otherSide = (side: Side): Side =>
  side === "white" ? "black" : "white";

export interface OpeningHead {
  id: OpeningId;
  name: string;
  side: Side;
}

/** With the marks that belong in print: "King’s Gambit" and "1…e5". */
export function findOpeningHead(id: unknown): OpeningHead | undefined {
  const found = OPENINGS.find((opening) => opening.id === id);
  if (!found) return undefined;
  const name = found.name.replace("...", "…").replaceAll("'", "’");
  return { ...found, name };
}

export interface Replayed {
  /** The board at the start and after each move. */
  fens: string[];
  moves: { from: Square; to: Square; uci: string }[];
}

/** Stops at a move that can't be played, such as in an address typed by hand. */
export function replayMoves(sans: string[]): Replayed {
  const chess = new Chess();
  const fens = [chess.fen()];
  const moves: Replayed["moves"] = [];
  for (const san of sans) {
    try {
      const { from, to, lan } = chess.move(san);
      moves.push({ from, to, uci: lan });
      fens.push(chess.fen());
    } catch {
      break;
    }
  }
  return { fens, moves };
}

/** What can follow `path`, which starts after the opening's own moves. */
export function movesAfter(
  course: OpeningCourse,
  path: string[]
): CourseMove[] | undefined {
  let next: CourseMove[] = course.lines;
  for (const san of path) {
    const move = next.find((one) => one.san === san);
    if (!move) return undefined;
    next = move.next ?? [];
  }
  return next;
}

export const moveAt = (
  course: OpeningCourse,
  path: string[]
): CourseMove | undefined =>
  movesAfter(course, path.slice(0, -1))?.find(({ san }) => san === path.at(-1));

export const lineOf = (
  course: OpeningCourse,
  path: string[]
): CourseLine | undefined => course.lines.find(({ san }) => san === path[0]);

/** Every way through the course, from the opponent's first reply to its end. */
export function branchesOf(course: OpeningCourse): string[][] {
  const walk = (move: CourseMove): string[][] =>
    move.next?.length
      ? move.next.flatMap(walk).map((rest) => [move.san, ...rest])
      : [[move.san]];
  return course.lines.flatMap(walk);
}

const startsWith = (moves: string[], first: string[]) =>
  first.every((san, index) => moves[index] === san);

const isIn = (branches: { moves: string }[] | undefined, path: string[]) =>
  !!branches?.some(({ moves }) => startsWith(splitMoves(moves), path));

/** Whether a branch through `path` has been played to its end on the board. */
export const isSeen = (progress: OpeningProgress | undefined, path: string[]) =>
  isIn(progress?.seen, path);

/** Whether a branch through `path` has also been passed in practice. */
export const isLearnt = (
  progress: OpeningProgress | undefined,
  path: string[]
) => isIn(progress?.learnt, path);

/** How many lines, one per reply, are seen and learnt. Learnt ones are both. */
export const countLines = (
  replies: string[],
  progress: OpeningProgress | undefined
) => ({
  lines: replies.length,
  seen: replies.filter((san) => isSeen(progress, [san])).length,
  learnt: replies.filter((san) => isLearnt(progress, [san])).length,
});

/**
 * Where to go on: the branch the player is in the middle of, then the first
 * line that isn't seen, then the branches inside the lines. Undefined at the
 * end.
 */
export function findNextPath(
  course: OpeningCourse,
  progress: OpeningProgress | undefined
): string[] | undefined {
  const halfway = progress?.halfway
    .map(({ moves }) => splitMoves(moves))
    .find((path) => movesAfter(course, path));
  if (halfway) return halfway;

  const line = course.lines.find(({ san }) => !isSeen(progress, [san]));
  if (line) return [line.san];

  const branch = branchesOf(course).find((path) => !isSeen(progress, path));
  if (!branch) return undefined;
  const isNew = branch.findIndex(
    (_, index) => !isSeen(progress, branch.slice(0, index + 1))
  );
  // The opponent's move is played. The player's own is left to find.
  return branch.slice(0, isNew % 2 === 0 ? isNew + 1 : isNew);
}

/** The move that comes next, as long as `played` is on the way to `goal`. */
export const nextOnTheWay = (
  goal: string[],
  played: string[]
): string | undefined =>
  startsWith(goal, played) ? goal[played.length] : undefined;

/** The same without the course, for the list of openings. */
export const findNextReply = (
  replies: string[],
  progress: OpeningProgress | undefined
) =>
  progress?.halfway
    .map(({ moves }) => splitMoves(moves)[0])
    .find((san) => replies.includes(san)) ??
  replies.find((san) => !isSeen(progress, [san]));

const boardOf = (fen: string) => fen.split(" ").slice(0, 3).join(" ");

/** Every position that was counted, found by the board however it came about. */
export type FindPosition = (fen: string) => OpeningPosition | undefined;

export function positionFinder(lines: OpeningLines): FindPosition {
  const played = new Map<string, OpeningPosition>();
  for (const position of lines.positions) {
    const board = boardOf(
      replayMoves(splitMoves(position.moves)).fens.at(-1) ?? ""
    );
    if (!played.has(board)) played.set(board, position);
  }
  return (fen) => played.get(boardOf(fen));
}

/** How often club players choose a move, in %. */
export function shareOf(
  find: FindPosition,
  fen: string,
  san: string
): number | undefined {
  const position = find(fen);
  if (!position || position.games[0] < MIN_GAMES) return undefined;
  // Moves that are hardly ever played aren't listed.
  const club = position.next.find(([move]) => move === san)?.[1];
  return club && Math.round((100 * club) / position.games[0]);
}

/** In %, to be listed beside the moves of the course. */
const COMMON = { player: 15, opponent: 5 };
/** In hundredths of a pawn. A move that gives away more isn't suggested. */
const MOST_LOST = 50;

/**
 * Other moves that many people play here. The player's own only when they are
 * sound, because a list of moves reads as advice.
 */
export function commonMoves(
  find: FindPosition,
  lines: OpeningLines,
  fen: string,
  isPlayer: boolean
): string[] {
  const position = find(fen);
  if (!position) return [];
  const board = boardOf(fen);
  const isSound = (san: string) => {
    const after = new Chess(fen);
    after.move(san);
    const then = find(after.fen())?.cp;
    if (then === undefined || position.cp === undefined) return false;
    const lost = (position.cp - then) * (after.turn() === "b" ? 1 : -1);
    return (
      lost <= MOST_LOST &&
      !lines.mistakes.some(
        ({ moves, played }) =>
          played === san &&
          boardOf(replayMoves(splitMoves(moves)).fens.at(-1)!) === board
      )
    );
  };
  const least = isPlayer ? COMMON.player : COMMON.opponent;
  return position.next
    .map(([san]) => san)
    .filter(
      (san) =>
        (shareOf(find, fen, san) ?? 0) >= least && (!isPlayer || isSound(san))
    );
}

/** The lessons are typed with straight quotes. */
export const print = (text: string) => text.replaceAll("'", "’");

/** Why one of the opening's own moves is played. Undefined before the first. */
export function whyInOpening(
  lesson: OpeningLesson,
  start: string[],
  index: number
): string | undefined {
  const listed = lesson.mainLine.moves[index];
  return listed && listed.san === start[index] ? print(listed.why) : undefined;
}
