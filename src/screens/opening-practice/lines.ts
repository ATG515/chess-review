import type { Side } from "@/core";
import type { CourseMove, OpeningCourse } from "@/lib/learn";

/** The part of a course that practice needs. */
export type Course = Pick<OpeningCourse, "start" | "lines">;

/** One way through the opening, to be played from memory. */
export interface PracticeLine {
  /** As progress keeps it, to save the result under the same words. */
  moves: string;
  /** From the opponent's first reply to the player's last move. */
  path: CourseMove[];
}

/** What progress knows, as far as practice needs it. */
export interface Known {
  seen: { moves: string }[];
  halfway?: { moves: string }[];
}

/** One sitting is never longer than this. */
export const MOST_LINES = 10;

/** Lines that need it come up this much more often than the others. */
const NEEDED_WEIGHT = 3;

const split = (moves: string) => moves.split(" ").filter(Boolean);

export const sideOf = ({ start }: Pick<Course, "start">): Side =>
  split(start).length % 2 === 1 ? "white" : "black";

/** As much of these moves as the course still has, up to a move of the player. */
const follow = (course: Course, moves: string): CourseMove[] => {
  const path: CourseMove[] = [];
  let options: CourseMove[] = course.lines;
  for (const san of split(moves)) {
    const move = options.find((option) => option.san === san);
    if (!move) break;
    path.push(move);
    options = move.next ?? [];
  }
  return path.slice(0, path.length - (path.length % 2));
};

/** Every line the player has seen, or seen as far as the moves go. */
export const linesToPractise = (
  course: Course,
  { seen, halfway = [] }: Known
): PracticeLine[] => {
  const lines = [...seen, ...halfway]
    .map(({ moves }) => ({ moves, path: follow(course, moves) }))
    .filter(({ path }) => path.length);
  // The first part of a longer line is practised with that line.
  return lines.filter(
    ({ path }, i) =>
      !lines.some(
        (other, j) =>
          j !== i &&
          path.every((move, step) => other.path[step] === move) &&
          (other.path.length > path.length || j < i)
      )
  );
};

/** Whether all of it was played, and not only the moves seen so far. */
export const isWhole = ({ path }: PracticeLine) => !path.at(-1)?.next?.length;

/** A mixed order. Needed lines are likelier to be in it, and to come early. */
export const pickLines = (
  lines: PracticeLine[],
  isNeeded: (line: PracticeLine) => boolean,
  random: () => number = Math.random
): PracticeLine[] =>
  lines
    .map((line) => ({
      line,
      rank: random() ** (1 / (isNeeded(line) ? NEEDED_WEIGHT : 1)),
    }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, MOST_LINES)
    .map(({ line }) => line);

/** "4…Nf6" for the ply after the start, counted from 0. */
export const nameMove = (
  course: Pick<Course, "start">,
  step: number,
  san: string
) => {
  const ply = split(course.start).length + step;
  return `${Math.floor(ply / 2) + 1}${ply % 2 ? "…" : "."}${san}`;
};

export const movesBefore = (
  course: Course,
  line: PracticeLine,
  step: number
) => [
  ...split(course.start),
  ...line.path.slice(0, step).map(({ san }) => san),
];
