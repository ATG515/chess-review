import type { OpeningCourse } from "@/lib/learn";

export const STEPS = 5;

/** What "Next" and "Back" go through: a step, or one idea inside a step. */
export interface ReadingPage {
  /** From 0. */
  step: number;
  /** Which idea of the step is on the board. */
  picked: number;
  plan: "mine" | "theirs";
}

/** The pawns, the key squares and both plans are read idea by idea. */
export function pagesOf({
  pawns,
  keys,
  plans,
}: Pick<OpeningCourse, "pawns" | "keys" | "plans">): ReadingPage[] {
  const ideas = (
    step: number,
    items: unknown[],
    plan: ReadingPage["plan"] = "mine"
  ) => items.map((_, picked) => ({ step, picked, plan }));
  return [
    { step: 0, picked: 0, plan: "mine" },
    { step: 1, picked: 0, plan: "mine" },
    ...ideas(2, pawns.items),
    ...ideas(3, keys.items),
    ...ideas(4, plans.mine.items),
    ...ideas(4, plans.theirs.items, "theirs"),
  ];
}
