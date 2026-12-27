import type { OpeningCourse } from "./types";

/** Enough of a course to show its card, without loading the whole of it. */
export interface CourseSummary extends Pick<OpeningCourse, "id" | "start"> {
  /** The other side's replies to `start`, one per line to learn. */
  replies: string[];
}

/** The openings that can be learnt. A test compares it with the files. */
export const COURSES: CourseSummary[] = [
  {
    id: "london",
    start: "d4 d5 Bf4",
    replies: ["Nc6", "Nf6", "Bf5", "e6", "c5"],
  },
  {
    id: "italian",
    start: "e4 e5 Nf3 Nc6 Bc4",
    replies: ["Nf6", "Bc5", "h6", "d6", "Nd4", "f5", "Be7"],
  },
  {
    id: "queens-gambit",
    start: "d4 d5 c4",
    replies: ["dxc4", "e6", "Nf6", "c6", "Bf5", "Nc6"],
  },
  {
    id: "ruy-lopez",
    start: "e4 e5 Nf3 Nc6 Bb5",
    replies: ["Nf6", "d6", "a6", "Bc5", "Nge7", "Nd4", "f5"],
  },
  {
    id: "scotch",
    start: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
    replies: ["Nxd4", "Nf6", "Bc5", "Qf6", "Bb4+", "d6"],
  },
  {
    id: "english",
    start: "c4",
    replies: ["e5", "d5", "e6", "Nf6", "c5", "d6"],
  },
  {
    id: "vienna",
    start: "e4 e5 Nc3",
    replies: ["Nf6", "Nc6", "Bc5", "d6", "c6"],
  },
  {
    id: "kings-gambit",
    start: "e4 e5 f4",
    replies: ["exf4", "Nc6", "d6", "f6", "d5", "Bc5"],
  },
  {
    id: "nimzowitsch-larsen",
    start: "b3",
    replies: ["e5", "d5", "Nf6", "c5", "e6"],
  },
  {
    id: "kings-indian-attack",
    start: "e4 e6 d3",
    replies: ["d5", "c5", "Nc6", "e5", "b6"],
  },
  {
    id: "open-game",
    start: "e4 e5",
    replies: ["Nf3", "Bc4", "d4", "Nc3", "f4", "Qh5"],
  },
  {
    id: "sicilian",
    start: "e4 c5",
    replies: ["Nf3", "Bc4", "d4", "Nc3", "c3", "f4"],
  },
  {
    id: "scandinavian",
    start: "e4 d5",
    replies: ["exd5", "e5", "Nf3", "Nc3", "d3"],
  },
  {
    id: "caro-kann",
    start: "e4 c6",
    replies: ["d4", "Nf3", "Bc4", "Nc3", "d3", "c4"],
  },
  {
    id: "french",
    start: "e4 e6",
    replies: ["d4", "Nf3", "Bc4", "e5", "Nc3"],
  },
  {
    id: "pirc-modern",
    start: "e4 d6",
    replies: ["d4", "Nf3", "Bc4", "Nc3", "f4"],
  },
  {
    id: "kings-indian",
    start: "d4 Nf6 c4 g6",
    replies: ["Nc3", "Nf3", "g3", "e3", "Bg5"],
  },
  {
    id: "queens-gambit-accepted",
    start: "d4 d5 c4 dxc4",
    replies: ["e4", "Nc3", "e3", "Nf3", "Qa4+"],
  },
  {
    id: "queens-gambit-declined",
    start: "d4 d5 c4 e6",
    replies: ["Nc3", "cxd5", "Nf3", "e3", "a3", "Bf4"],
  },
  {
    id: "slav",
    start: "d4 d5 c4 c6",
    replies: ["Nc3", "Nf3", "e3", "cxd5", "Bf4"],
  },
];
