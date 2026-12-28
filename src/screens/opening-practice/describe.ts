import type { Side } from "@/core";
import type { ExplanationCardProps } from "@/ui";
import { type Course, isWhole, nameMove, sideOf } from "./lines";
import { sayWhat } from "./judge";
import { type LineResult, type PracticeState, wanted } from "./practice";

/** The words of the black card, all but how it looks. */
export type PracticeWords = Pick<
  ExplanationCardProps,
  "move" | "tag" | "first" | "second" | "tone" | "text"
>;

const other = (side: Side): Side => (side === "white" ? "black" : "white");
const nameSide = (side: Side) => (side === "white" ? "White" : "Black");

const join = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const nameSteps = (course: Course, { line, slips }: LineResult) =>
  [...slips]
    .sort((a, b) => a - b)
    .map((step) => nameMove(course, step, line.path[step].san));

/** What the black card says. It never says which line is being played. */
export const describePractice = (
  course: Course,
  state: PracticeState
): PracticeWords => {
  const { phase, step, lines, index, results } = state;
  const { path } = lines[index];
  const you = sideOf(course);
  const they = other(you);
  const last = path[step - 1];
  const move = last && {
    label: nameMove(course, step - 1, last.san),
    side: step % 2 ? they : you,
  };

  switch (phase.name) {
    case "tried": {
      const { san, sound, text } = phase.tried;
      const tried = { label: nameMove(course, step, san), side: you };
      return sound
        ? {
            move: tried,
            tag: { label: "Good move", tone: "green" },
            first: "That works too,",
            second: "but it isn’t your line.",
            tone: "danger",
            text: `${text} In this line, another move comes first.`,
          }
        : {
            move: tried,
            tag: { label: "Not this move", tone: "amber" },
            first: `${san} gives`,
            second: "something away.",
            tone: "danger",
            text,
          };
    }
    case "shown": {
      const answer = wanted(state)!;
      return {
        move: { label: nameMove(course, step, answer.san), side: you },
        tag: { label: "The answer", tone: "lime" },
        ...answer.say,
      };
    }
    case "ended": {
      const result = results[results.length - 1];
      const missed = nameSteps(course, result);
      const met = `You were playing against ${nameMove(course, 0, path[0].san)}.`;
      return {
        move,
        tag: {
          label:
            isWhole(result.line) && !missed.length
              ? "Branch learnt"
              : "Branch finished",
          tone: "green",
          icon: "check",
        },
        first: missed.length
          ? missed.length === 1
            ? "One slip,"
            : `${missed.length} slips,`
          : "All of it,",
        second: missed.length ? "the rest from memory." : "from memory.",
        text: missed.length
          ? `${met} The ${missed.length === 1 ? "move" : "moves"} to remember: ${join(missed)}.`
          : met,
      };
    }
    case "ask":
      if (phase.hint) {
        return {
          move,
          tag: { label: "Hint", tone: "lime" },
          first: last.say.first,
          second: last.say.second,
          text: "The marked piece is the one to move.",
        };
      }
  }

  // Yours is on the board, or theirs has just answered it.
  const yours = step % 2 ? step - 2 : step - 1;
  const right = path[yours];
  return {
    move,
    tag: right && {
      label: `${nameMove(course, yours, right.san)} was right`,
      tone: "green",
      icon: "check",
    },
    first: right ? `${nameSide(they)} answers.` : `${nameSide(they)} moves.`,
    second: "What do you play?",
    text: right
      ? sayWhat(right.san, right.why)
      : "Play your answer on the board.",
  };
};

/** One row per line at the end, when it no longer gives anything away. */
export const describeResults = (course: Course, results: LineResult[]) =>
  results.map((result) => {
    const { path, moves } = result.line;
    const isAlone =
      results.filter(({ line }) => line.path[0].san === path[0].san).length ===
      1;
    const missed = nameSteps(course, result);
    return {
      moves,
      name:
        isAlone || !path[2]
          ? nameMove(course, 0, path[0].san)
          : `${nameMove(course, 0, path[0].san)} and ${nameMove(course, 2, path[2].san)}`,
      isClean: !missed.length,
      text: missed.length
        ? `You missed ${join(missed)}`
        : isWhole(result.line)
          ? "Learnt, all from memory"
          : "All from memory so far",
    };
  });

export const describeEnd = (results: LineResult[]) => {
  const slipped = results.filter(({ slips }) => slips.length).length;
  const clean = results.length - slipped;
  const text = !slipped
    ? "They come back in a few days, a little later each time."
    : slipped === 1
      ? "The one you slipped on comes back tomorrow."
      : `The ${slipped} you slipped on come back tomorrow.`;
  if (!clean) {
    return { first: "Not all of it yet.", second: "It will stick.", text };
  }
  return {
    first: slipped
      ? `${clean} of ${results.length} branches`
      : results.length === 1
        ? "The whole branch"
        : "Every branch",
    second: "from memory.",
    text,
  };
};
