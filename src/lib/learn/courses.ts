import type { OpeningCourse } from "./types";

/** Enough of a course to show its card, without loading the whole of it. */
export interface CourseSummary extends Pick<
  OpeningCourse,
  "id" | "tagline" | "start"
> {
  /** The other side's replies to `start`, one per line to learn. */
  replies: string[];
}

/** The openings that can be learnt. A test compares it with the files. */
export const COURSES: CourseSummary[] = [
  {
    id: "italian",
    tagline: "Aim at f7, then build a centre",
    start: "e4 e5 Nf3 Nc6 Bc4",
    replies: ["Nf6", "Bc5", "h6", "d6", "Nd4", "f5", "Be7"],
  },
];
