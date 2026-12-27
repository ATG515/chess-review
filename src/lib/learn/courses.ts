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
    id: "london",
    tagline: "Same setup against almost anything",
    start: "d4 d5 Bf4",
    replies: ["Nc6", "Nf6", "Bf5", "e6", "c5"],
  },
  {
    id: "italian",
    tagline: "Aim at f7, then build a centre",
    start: "e4 e5 Nf3 Nc6 Bc4",
    replies: ["Nf6", "Bc5", "h6", "d6", "Nd4", "f5", "Be7"],
  },
  {
    id: "queens-gambit",
    tagline: "Trade a side pawn for the centre",
    start: "d4 d5 c4",
    replies: ["dxc4", "e6", "Nf6", "c6", "Bf5", "Nc6"],
  },
  {
    id: "ruy-lopez",
    tagline: "Press on e5 for the whole game",
    start: "e4 e5 Nf3 Nc6 Bb5",
    replies: ["Nf6", "d6", "a6", "Bc5", "Nge7", "Nd4", "f5"],
  },
  {
    id: "scotch",
    tagline: "Open the centre on move three",
    start: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
    replies: ["Nxd4", "Nf6", "Bc5", "Qf6", "Bb4+", "d6"],
  },
  {
    id: "english",
    tagline: "Control d5 from the side",
    start: "c4",
    replies: ["e5", "d5", "e6", "Nf6", "c5", "d6"],
  },
  {
    id: "vienna",
    tagline: "Protect e4, then push f4",
    start: "e4 e5 Nc3",
    replies: ["Nf6", "Nc6", "Bc5", "d6", "c6"],
  },
  {
    id: "kings-gambit",
    tagline: "Give a pawn, get the attack",
    start: "e4 e5 f4",
    replies: ["exf4", "Nc6", "d6", "f6", "d5", "Bc5"],
  },
  {
    id: "nimzowitsch-larsen",
    tagline: "Attack e5 from the corner",
    start: "b3",
    replies: ["e5", "d5", "Nf6", "c5", "e6"],
  },
  {
    id: "kings-indian-attack",
    tagline: "One setup, then attack the king",
    start: "e4 e6 d3",
    replies: ["d5", "c5", "Nc6", "e5", "b6"],
  },
  {
    id: "open-game",
    tagline: "Meet e4 in the centre",
    start: "e4 e5",
    replies: ["Nf3", "Bc4", "d4", "Nc3", "f4", "Qh5"],
  },
  {
    id: "sicilian",
    tagline: "Fight for d4 from the side",
    start: "e4 c5",
    replies: ["Nf3", "Bc4", "d4", "Nc3", "c3", "f4"],
  },
  {
    id: "scandinavian",
    tagline: "Hit e4 on the very first move",
    start: "e4 d5",
    replies: ["exd5", "e5", "Nf3", "Nc3", "d3"],
  },
  {
    id: "caro-kann",
    tagline: "A solid centre, and a free bishop",
    start: "e4 c6",
    replies: ["d4", "Nf3", "Bc4", "Nc3", "d3", "c4"],
  },
  {
    id: "french",
    tagline: "Let White build, then attack d4",
    start: "e4 e6",
    replies: ["d4", "Nf3", "Bc4", "e5", "Nc3"],
  },
  {
    id: "pirc-modern",
    tagline: "Give them the centre, then hit it",
    start: "e4 d6",
    replies: ["d4", "Nf3", "Bc4", "Nc3", "f4"],
  },
  {
    id: "kings-indian",
    tagline: "Close the centre, attack the king",
    start: "d4 Nf6 c4 g6",
    replies: ["Nc3", "Nf3", "g3", "e3", "Bg5"],
  },
  {
    id: "queens-gambit-accepted",
    tagline: "Take the pawn, then hit d4",
    start: "d4 d5 c4 dxc4",
    replies: ["e4", "Nc3", "e3", "Nf3", "Qa4+"],
  },
  {
    id: "queens-gambit-declined",
    tagline: "Hold d5, then free your game",
    start: "d4 d5 c4 e6",
    replies: ["Nc3", "cxd5", "Nf3", "e3", "a3", "Bf4"],
  },
  {
    id: "slav",
    tagline: "Hold d5 and free your bishop",
    start: "d4 d5 c4 c6",
    replies: ["Nc3", "Nf3", "e3", "cxd5", "Bf4"],
  },
];
