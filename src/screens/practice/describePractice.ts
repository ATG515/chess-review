import type { MoveQuality } from "@/core";
import type { PracticeResultProps } from "@/ui";
import { hintFor, type PracticeMove } from "./practiceMove";
import type { Attempt } from "./usePractice";

export interface TaskWords {
  first: string;
  second: string;
  badge?: MoveQuality;
}

/** The two lines beside the board. */
export const describeTask = (
  move: PracticeMove,
  attempt: Attempt
): TaskWords => {
  switch (attempt.phase) {
    case "ask":
      return {
        first: `You played ${move.played.san}.`,
        second: attempt.hint ? hintFor(move).text : "What is better?",
      };
    case "thinking":
      return { first: `You played ${move.played.san}.`, second: "Let’s see…" };
    case "wrong": {
      const { text, quality } = attempt.answer;
      return { ...splitSentence(text), badge: quality };
    }
    case "found":
      return {
        first: "You found it.",
        second: attempt.answer.text,
        badge: "best",
      };
    case "shown":
      return {
        first: `${move.best.san} was the move.`,
        second: attempt.answer.text,
        badge: "best",
      };
    case "skipped":
      return { first: "Skipped.", second: "Come back any time." };
  }
};

/** Where a sentence can turn into the italic line. */
const TURN = /,? (?=and (?:become|open|still)|so |where |unguarded|together)/;

/** "Their pawn can take" and "and become a queen." */
export const splitSentence = (
  text: string
): Pick<TaskWords, "first" | "second"> => {
  const turn = TURN.exec(text);
  if (!turn) return { first: "Not the best yet.", second: text };
  return {
    first: text.slice(0, turn.index),
    second: text.slice(turn.index + turn[0].length),
  };
};

export const outcomeOf = ({
  phase,
  wrongTries,
}: Attempt): PracticeResultProps["outcome"] => {
  if (phase === "shown") return "shown";
  if (phase !== "found") return "skipped";
  if (wrongTries === 0) return "first-try";
  return wrongTries === 1 ? "second-try" : "later-try";
};

/** Up to this many, each move's result is shown. More are added up. */
export const FEW = 3;

const NUMBERS = ["None", "One", "Two", "Three"];

export const describeDone = (
  attempts: Attempt[]
): { first: string; second: string } => {
  const all = attempts.length;
  const found = attempts.filter(({ phase }) => phase === "found").length;
  const isFew = all <= FEW;
  if (!found) {
    return {
      first: "None found yet.",
      second: isFew ? "Try them again." : "Have another go.",
    };
  }
  if (found < all) {
    const left = all - found;
    return isFew
      ? {
          first: `${NUMBERS[found]} of ${NUMBERS[all].toLowerCase()} found.`,
          second: "Try the rest again.",
        }
      : {
          first: `${found} of ${all} found.`,
          second:
            left === 1
              ? "Try the last one again."
              : `Try the last ${left} again.`,
        };
  }
  return {
    first:
      all === 1
        ? "You found it."
        : all === 2
          ? "Both found."
          : `All ${isFew ? "three" : all} found.`,
    second: "Now in a real game.",
  };
};
