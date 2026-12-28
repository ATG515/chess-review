import type { Side } from "@/core";
import type { CourseMove, OpeningCourse } from "@/lib/learn";
import { dueAt, type OpeningProgress } from "@/lib/progress";
import type { OpeningMapNode } from "@/ui";
import {
  type FindPosition,
  countBranches,
  labelOf,
  nameOf,
  otherSide,
  replayMoves,
  shareOf,
  splitMoves,
} from "./course";

/** These many lines are opened up. The others say how much more there is. */
const OPEN_LINES = 2;
const MAX_REPLIES = 3;

const ORDINAL = ["1st", "2nd", "3rd"];
const ordinal = (number: number) => ORDINAL[number - 1] ?? `${number}th`;

const isFading = (progress: OpeningProgress, path: string[], now: Date) =>
  progress.learnt.some(({ moves }) => {
    const branch = splitMoves(moves);
    const due = dueAt(progress, moves);
    return path.every((san, i) => branch[i] === san) && !!due && due <= now;
  });

/** A move is seen or learnt when every branch that goes through it is. */
const stateOf = (
  course: OpeningCourse,
  progress: OpeningProgress | undefined,
  path: string[],
  now: Date
): Pick<OpeningMapNode, "state" | "part"> => {
  const { branches, seen, learnt } = countBranches(course, progress, path);
  if (!progress || !seen) return { state: "new" };
  if (seen < branches) {
    return { state: "new", part: `${seen} of ${branches}` };
  }
  if (learnt < branches) return { state: "seen" };
  return { state: isFading(progress, path, now) ? "fading" : "learnt" };
};

/** The course as a map: the opponent's reply, the answer, and once more. */
export function mapOf(
  course: OpeningCourse,
  side: Side,
  find: FindPosition,
  progress: OpeningProgress | undefined,
  /** The moves on the board. The last of them that is on the map lights up. */
  current: string[] = [],
  now = new Date()
): { columns: string[]; nodes: OpeningMapNode[] } {
  const start = splitMoves(course.start);
  const nodes: OpeningMapNode[] = [];

  const add = (path: string[], row: number, move: CourseMove) => {
    const column = path.length - 1;
    const before = path.slice(0, -1);
    const share =
      column % 2 === 0
        ? shareOf(
            find,
            replayMoves([...start, ...before]).fens.at(-1)!,
            move.san
          )
        : undefined;
    const parent = nodes.find(({ id }) => id === before.join(" "));
    // An answer is as thick as the reply. A later reply is a part of it.
    const weight =
      share === undefined
        ? parent?.weight
        : parent
          ? ((parent.weight ?? 0) * share) / 100
          : share;
    nodes.push({
      id: path.join(" "),
      column,
      row,
      label: labelOf(start.length + column, move.san),
      note: move.short ?? move.why,
      share,
      weight,
      ...stateOf(course, progress, path, now),
      from: before.length ? before.join(" ") : undefined,
    });
  };

  let top = 0;
  course.lines.forEach((line, index) => {
    const answer = line.next?.[0];
    const replies = answer?.next ?? [];
    const open = index < OPEN_LINES ? replies.slice(0, MAX_REPLIES) : [];
    const height = Math.max(open.length, 1);
    const middle = top + Math.floor((height - 1) / 2);
    add([line.san], middle, line);
    if (answer) add([line.san, answer.san], middle, answer);
    open.forEach((reply, i) => {
      const path = [line.san, answer!.san, reply.san];
      add(path, top + i, reply);
      const next = reply.next?.[0];
      if (next) add([...path, next.san], top + i, next);
    });
    if (!open.length && replies.length && answer) {
      nodes.push({
        id: `${line.san} more`,
        column: 2,
        row: middle,
        note: `${replies.length} more ${replies.length === 1 ? "reply" : "replies"}`,
        weight: 0,
        state: "new",
        from: `${line.san} ${answer.san}`,
      });
    }
    top += height;
  });

  for (let length = current.length; length > 0; length--) {
    const here = nodes.find(
      ({ id }) => id === current.slice(0, length).join(" ")
    );
    if (here) {
      here.state = "current";
      break;
    }
  }

  const first = Math.floor(start.length / 2) + 1;
  // Black's answer has the same number, White's the next one.
  const them = `${nameOf(otherSide(side))}’s`;
  return {
    columns: [
      `${them} ${ordinal(first)} move`,
      "You",
      `${them} ${ordinal(first + 1)} move`,
      "You",
    ],
    nodes,
  };
}
