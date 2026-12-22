import type { MoveQuality } from "@/core";

/** One real game, for the catalogue only. */
export const SAMPLE_MOVES =
  "e4 e5 Nf3 Nc6 Bc4 Bc5 d3 h6 Be3 Bxe3 fxe3 Nf6 Nc3 d6 O-O Bg4 d4 exd4 exd4 O-O d5 Na5 Be2 Re8 b4 Nxe4 Nxe4 Rxe4 bxa5 Qe8 Re1 Qe7 Bd3 Rxe1+ Qxe1 Qf6 Qg3 Qxa1+ Bf1 Bxf3 Qxf3 Re8 Qb3 Re1 Qd3 Rd1 Qc4 Qe5 Qxc7 Qe3+ Kh1 Rxf1#".split(
    " "
  );

export const SAMPLE_QUALITY: Record<number, MoveQuality> = {
  21: "inaccuracy",
  22: "mistake",
  24: "blunder",
  25: "great",
  29: "great",
  31: "inaccuracy",
  32: "inaccuracy",
  33: "inaccuracy",
  37: "blunder",
  49: "inaccuracy",
};

export const SAMPLE_CHANCES = [
  52, 53, 52, 53, 51, 52, 52, 51, 52, 50, 49, 50, 49, 50, 50, 51, 49, 50, 51,
  50, 50, 43, 57, 55, 62, 86, 87, 88, 86, 90, 88, 84, 88, 86, 86, 86, 86, 8, 8,
  7, 7, 6, 6, 6, 5, 5, 5, 4, 4, 2, 1, 0, 0,
];
