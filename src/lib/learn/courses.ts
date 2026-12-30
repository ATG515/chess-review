import type { OpeningCourse } from "./types";

/** Enough of a course to show its card, without loading the whole of it. */
export interface CourseSummary extends Pick<OpeningCourse, "id" | "start"> {
  /**
   * The other side's replies to `start`, one per line to learn, and how many
   * branches each line has.
   */
  replies: Record<string, number>;
}

/** The openings that can be learnt. A test compares it with the files. */
export const COURSES: CourseSummary[] = [
  {
    id: "london",
    start: "d4 d5 Bf4",
    replies: { Nc6: 4, Nf6: 2, Bf5: 1, e6: 2, c5: 2 },
  },
  {
    id: "italian",
    start: "e4 e5 Nf3 Nc6 Bc4",
    replies: { Nf6: 3, Bc5: 3, h6: 2, d6: 1, Nd4: 1, f5: 1, Be7: 2 },
  },
  {
    id: "queens-gambit",
    start: "d4 d5 c4",
    replies: { dxc4: 3, e6: 3, Nf6: 2, c6: 3, Bf5: 1, Nc6: 1 },
  },
  {
    id: "bishops-opening",
    start: "e4 e5 Bc4",
    replies: { Nf6: 4, Nc6: 2, Bc5: 2, d6: 2, c6: 1 },
  },
  {
    id: "ruy-lopez",
    start: "e4 e5 Nf3 Nc6 Bb5",
    replies: { Nf6: 2, d6: 2, a6: 3, Bc5: 2, Nge7: 1, Nd4: 1, f5: 1 },
  },
  {
    id: "four-knights",
    start: "e4 e5 Nf3 Nc6 Nc3",
    replies: { Nf6: 5, Bc5: 2, Bb4: 3, d6: 2, a6: 1 },
  },
  {
    id: "scotch",
    start: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4",
    replies: { Nxd4: 3, Nf6: 1, Bc5: 1, Qf6: 1, "Bb4+": 1, d6: 1 },
  },
  {
    id: "english",
    start: "c4",
    replies: { e5: 2, d5: 1, e6: 1, Nf6: 2, c5: 1, d6: 1 },
  },
  {
    id: "jobava-london",
    start: "d4 d5 Nc3",
    replies: { Nf6: 6, e6: 1, Nc6: 1, Bf5: 2, c6: 1 },
  },
  {
    id: "vienna",
    start: "e4 e5 Nc3",
    replies: { Nf6: 3, Nc6: 2, Bc5: 1, d6: 1, c6: 1 },
  },
  {
    id: "kings-gambit",
    start: "e4 e5 f4",
    replies: { exf4: 4, Nc6: 2, d6: 1, f6: 1, d5: 1, Bc5: 1 },
  },
  {
    id: "nimzowitsch-larsen",
    start: "b3",
    replies: { e5: 3, d5: 3, Nf6: 1, c5: 1, e6: 1 },
  },
  {
    id: "kings-indian-attack",
    start: "e4 e6 d3",
    replies: { d5: 2, c5: 1, Nc6: 1, e5: 1, b6: 1 },
  },
  {
    id: "reti",
    start: "Nf3",
    replies: { d5: 5, Nc6: 1, Nf6: 2, d6: 1, e6: 1, c5: 1 },
  },
  {
    id: "alapin",
    start: "e4 c5 c3",
    replies: { Nc6: 3, e6: 1, d5: 3, d6: 1, Nf6: 2, e5: 1, g6: 1 },
  },
  {
    id: "open-game",
    start: "e4 e5",
    replies: { Nf3: 7, Bc4: 2, d4: 2, Nc3: 2, f4: 1, Qh5: 1 },
  },
  {
    id: "sicilian",
    start: "e4 c5",
    replies: { Nf3: 4, Bc4: 2, d4: 2, Nc3: 2, c3: 1, f4: 1 },
  },
  {
    id: "scandinavian",
    start: "e4 d5",
    replies: { exd5: 4, e5: 1, Nf3: 1, Nc3: 1, d3: 1 },
  },
  {
    id: "caro-kann",
    start: "e4 c6",
    replies: { d4: 4, Nf3: 3, Bc4: 2, Nc3: 2, d3: 1, c4: 1 },
  },
  {
    id: "french",
    start: "e4 e6",
    replies: { d4: 5, Nf3: 3, Bc4: 1, e5: 1, Nc3: 1 },
  },
  {
    id: "philidor",
    start: "e4 e5 Nf3 d6",
    replies: { Bc4: 3, d4: 4, Nc3: 1, h3: 1, c3: 2, "Bb5+": 1 },
  },
  {
    id: "pirc-modern",
    start: "e4 d6",
    replies: { d4: 5, Nf3: 1, Bc4: 1, Nc3: 1, f4: 1 },
  },
  {
    id: "petroff",
    start: "e4 e5 Nf3 Nf6",
    replies: { Nc3: 3, Nxe5: 5, Bc4: 2, d3: 1, d4: 3 },
  },
  {
    id: "queens-gambit-accepted",
    start: "d4 d5 c4 dxc4",
    replies: { e4: 2, Nc3: 1, e3: 1, Nf3: 1, "Qa4+": 1 },
  },
  {
    id: "queens-gambit-declined",
    start: "d4 d5 c4 e6",
    replies: { Nc3: 3, cxd5: 1, Nf3: 2, e3: 1, a3: 1, Bf4: 1 },
  },
  {
    id: "slav",
    start: "d4 d5 c4 c6",
    replies: { Nc3: 3, Nf3: 2, e3: 1, cxd5: 1, Bf4: 1 },
  },
  {
    id: "alekhine",
    start: "e4 Nf6",
    replies: { e5: 6, Nc3: 2, Nf3: 1, d3: 1, Bc4: 1 },
  },
  {
    id: "kings-indian",
    start: "d4 Nf6 c4 g6",
    replies: { Nc3: 4, Nf3: 1, g3: 1, e3: 1, Bg5: 1 },
  },
  {
    id: "dutch",
    start: "d4 f5",
    replies: { c4: 3, Bf4: 1, Nf3: 2, Nc3: 1, Bg5: 1, g3: 1, e4: 2 },
  },
  {
    id: "nimzo-indian",
    start: "d4 Nf6 c4 e6",
    replies: { Nc3: 6, Nf3: 2, a3: 1, Bg5: 2, g3: 1 },
  },
];
