import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { LineEval, PositionEval } from "@/types/eval";
import { MoveClassification } from "@/types/enums";
import { openings } from "@/data/openings";
import { getMovesClassification } from "./moveClassification";

type Score = { cp: number } | { mate: number };

const toLine = (move: string, score: Score, at: number): LineEval => ({
  pv: [move],
  depth: 13,
  multiPv: at + 1,
  ...score,
});

/** Names one move. Scores are from White's side, as in the app. */
const nameMove = (
  fen: string,
  move: string,
  lines: Record<string, Score>,
  after: Score,
  previous?: { fen: string; move: string },
  level?: number
) => {
  const board = new Chess(fen);
  board.move(move);
  const before: PositionEval = {
    bestMove: Object.keys(lines)[0],
    lines: Object.entries(lines).map(([uci, score], at) =>
      toLine(uci, score, at)
    ),
  };
  const positions = [before, { lines: [toLine("a1a1", after, 0)] }];
  const fens = [fen, board.fen()];
  const moves = [move];
  if (previous) {
    positions.unshift(before);
    fens.unshift(previous.fen);
    moves.unshift(previous.move);
  }
  const levels = { white: level, black: level };
  return getMovesClassification(positions, moves, fens, levels).at(-1)!
    .moveClassification;
};

const ROOK_SACRIFICE =
  "5r2/b3q1pk/Q2pp2p/1p2p3/1P2P3/P4N1P/5PP1/2R3K1 b - - 0 26";

describe("brilliant", () => {
  it("is a sound sacrifice in an open game", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { f8f3: { cp: -450 }, e7d7: { cp: 0 } },
        { cp: -500 }
      )
    ).toBe(MoveClassification.Splendid);
  });

  it("isn't given when another move wins as well", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { f8f3: { cp: -900 }, e7d7: { cp: -700 } },
        { cp: -900 }
      )
    ).toBe(MoveClassification.Best);
  });

  it("isn't given for a sacrifice that doesn't work", () => {
    expect(
      nameMove(
        ROOK_SACRIFICE,
        "f8f3",
        { e7d7: { cp: 0 }, f8f3: { cp: 400 } },
        { cp: 400 }
      )
    ).toBe(MoveClassification.Blunder);
  });

  it("is still given when the best move turns out to score a bit lower", () => {
    // Fischer's queen sacrifice in the Game of the Century.
    expect(
      nameMove(
        "r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 3 17",
        "g4e6",
        { g4e6: { cp: -270 }, c3b5: { cp: 140 } },
        { cp: -230 }
      )
    ).toBe(MoveClassification.Splendid);
  });

  it("is given once for leaving the same piece there", () => {
    // White leaves the rook on a1 to the knight, twice.
    const board = new Chess(
      "r2q1bnr/ppp2kpp/4pp2/3p1b2/Q1PP4/2N2NP1/PPn1PPBP/R1B2RK1 w - - 6 9"
    );
    const moves = ["c4d5", "e6d5", "f3h4"];
    const fens = [board.fen()];
    for (const move of moves) {
      board.move(move);
      fens.push(board.fen());
    }
    const positions = fens.map((_, at) => ({
      bestMove: moves[at],
      lines: [
        toLine(moves[at] ?? "g7g6", { cp: 300 }, 0),
        toLine("h2h3", { cp: 250 }, 1),
      ],
    }));
    const [, first, , second] = getMovesClassification(positions, moves, fens);
    expect(first.moveClassification).toBe(MoveClassification.Splendid);
    expect(second.moveClassification).toBe(MoveClassification.Best);
  });
});

describe("great", () => {
  // The knight can take a loose bishop, or do something quiet.
  const LOOSE = "4k3/pp6/8/3b4/8/2N5/PP6/4K3 w - - 0 1";

  it("is the only good move", () => {
    expect(
      nameMove(
        LOOSE,
        "c3b5",
        { c3b5: { cp: 0 }, e1d2: { cp: -400 } },
        { cp: 0 }
      )
    ).toBe(MoveClassification.Perfect);
  });

  it("needs less of a gap when the move isn't a capture", () => {
    const lines = { c3b5: { cp: 0 }, e1d2: { cp: -180 } };
    expect(nameMove(LOOSE, "c3b5", lines, { cp: 0 })).toBe(
      MoveClassification.Perfect
    );
  });

  it("can be a trade when nothing else works", () => {
    // A knight for a knight, where any other move loses.
    const fen = "4k3/pp3p2/4p3/3n4/8/2N5/PP6/4K3 w - - 0 1";
    const lines = { c3d5: { cp: 0 }, e1d2: { cp: -180 } };
    expect(nameMove(fen, "c3d5", lines, { cp: 0 })).toBe(
      MoveClassification.Perfect
    );
  });

  it("isn't taking a piece that is simply there", () => {
    expect(
      nameMove(
        LOOSE,
        "c3d5",
        { c3d5: { cp: 500 }, e1d2: { cp: 0 } },
        { cp: 500 }
      )
    ).toBe(MoveClassification.Best);
  });

  it("isn't moving an attacked piece to its only safe square", () => {
    expect(
      nameMove(
        "r2qk2r/pppb1p2/2nbpn1p/6p1/3P3B/P1NB1N2/1PP2PPP/R2Q1RK1 w kq - 0 11",
        "h4g3",
        { h4g3: { cp: 130 }, d4d5: { cp: -110 }, f1e1: { cp: -390 } },
        { cp: 120 }
      )
    ).toBe(MoveClassification.Best);
  });

  it("isn't stepping out of check with hardly any choice", () => {
    expect(
      nameMove(
        "1r2k2r/p1p2p2/2B4p/4pP2/3b4/8/P2K1PPP/1R6 b k - 2 19",
        "e8e7",
        { e8e7: { cp: -600 }, e8f8: { cp: 600 } },
        { cp: -600 }
      )
    ).toBe(MoveClassification.Best);
  });

  it.each([
    [
      "White",
      "7k/8/8/8/8/8/4PP2/6K1 w - - 0 1",
      "g1g2",
      { g1g2: { cp: 0 }, g1h1: { mate: -3 } },
    ],
    [
      "Black",
      "6k1/4pp2/8/8/8/8/8/7K b - - 0 1",
      "g8g7",
      { g8g7: { cp: 0 }, g8h8: { mate: 3 } },
    ],
  ])("is the only move that stops checkmate, for %s", (_, fen, move, lines) => {
    expect(nameMove(fen, move, lines, { cp: 0 })).toBe(
      MoveClassification.Perfect
    );
  });
});

describe("with a piece there to take", () => {
  const FEN = "1r1q3k/1Rp2prp/p1Qp4/2b1P3/P1P5/6PP/2P2P1K/4R3 b - - 2 26";
  const nameWith = (third: number) =>
    nameMove(
      FEN,
      "c5f2",
      { c5f2: { cp: -647 }, b8b7: { cp: -613 }, b8c8: { cp: third } },
      { cp: -647 }
    );

  it("is great to find something better, if little else is good", () => {
    expect(nameWith(-309)).toBe(MoveClassification.Perfect);
  });

  it("is only the best move when others are good too", () => {
    expect(nameWith(-560)).toBe(MoveClassification.Best);
  });
});

describe("after the other side's mistake", () => {
  // Black has just left the knight on e5 for the rook on e1.
  const EARLIER = "6k1/5ppp/2n5/8/8/8/5PPP/4R1K1 b - - 0 1";
  const FEN = "6k1/5ppp/8/4n3/8/8/5PPP/4R1K1 w - - 1 2";

  const nameReply = (
    move: string,
    after: Score,
    answer: string[],
    before = 500
  ) => {
    const board = new Chess(FEN);
    board.move(move);
    const line = (moves: string[], score: Score) => ({
      ...toLine(moves[0], score, 0),
      pv: moves,
    });
    const positions: PositionEval[] = [
      { bestMove: "c6d4", lines: [line(["c6d4"], { cp: 0 })] },
      { bestMove: "e1e5", lines: [line(["e1e5"], { cp: before })] },
      { lines: [line(answer, after)] },
    ];
    return getMovesClassification(
      positions,
      ["c6e5", move],
      [EARLIER, FEN, board.fen()]
    ).at(-1)!.moveClassification;
  };

  it("is a miss to let them get away with it", () => {
    expect(nameReply("g2g3", { cp: 0 }, ["e5c6"])).toBe(
      MoveClassification.Mistake
    );
  });

  it("is a miss to let a smaller advantage go", () => {
    expect(nameReply("g2g3", { cp: 0 }, ["e5c6"], 160)).toBe(
      MoveClassification.Mistake
    );
  });

  it("is still a miss when the chance was the whole game", () => {
    expect(nameReply("g2g3", { cp: -120 }, ["e5c6"], 900)).toBe(
      MoveClassification.Mistake
    );
  });

  it("is a blunder to lose a rook instead", () => {
    expect(nameReply("g2g3", { cp: -300 }, ["e5f3", "g1g2", "f3e1"])).toBe(
      MoveClassification.Blunder
    );
  });
});

describe("a smaller drop", () => {
  /** The pawn can take the knight. */
  const KNIGHT = "6k1/5ppp/8/8/8/2n5/1P3PPP/R5K1 w - - 0 1";
  /** The knight can take a pawn. */
  const PAWN = "6k1/5ppp/8/8/8/2n5/4PPPP/R5K1 w - - 0 1";
  /** The knight needs three moves to take a pawn. */
  const LATER = "6k1/5ppp/8/8/8/2n5/2P2PPP/R5K1 w - - 0 1";
  const nameWith = (best: string[], answer: string[], fen = KNIGHT) => {
    const board = new Chess(fen);
    board.move("h2h3");
    const line = (moves: string[], cp: number) => ({
      ...toLine(moves[0], { cp }, 0),
      pv: moves,
    });
    return getMovesClassification(
      [
        { bestMove: best[0], lines: [line(best, 150)] },
        { lines: [line(answer, 0)] },
      ],
      ["h2h3"],
      [fen, board.fen()]
    )[1].moveClassification;
  };

  it("is a miss when it overlooks winning a piece", () => {
    expect(nameWith(["b2c3", "g7g6"], ["c3d5"])).toBe(
      MoveClassification.Mistake
    );
  });

  it("is a miss when it leaves a pawn to be taken", () => {
    expect(nameWith(["a1a3", "g7g6"], ["c3e2", "g1h1"], PAWN)).toBe(
      MoveClassification.Mistake
    );
  });

  it("is an inaccuracy when the pawn only goes much later", () => {
    const answer = ["c3d5", "g1h2", "d5b4", "h2g1", "b4c2", "a1a8"];
    expect(nameWith(["a1a3", "g7g6"], answer, LATER)).toBe(
      MoveClassification.Inaccuracy
    );
  });

  it("is an inaccuracy when it only makes the position worse", () => {
    expect(nameWith(["g2g3", "g7g6"], ["g7g6"])).toBe(
      MoveClassification.Inaccuracy
    );
  });
});

describe("a big drop without a chance missed", () => {
  const FEN = "6k1/5ppp/8/8/8/8/3r1PPP/R5K1 w - - 0 1";
  const lines = { a1a8: { cp: 0 } };

  it("is an inaccuracy when nothing was there to see", () => {
    expect(nameMove(FEN, "h2h3", lines, { cp: -400 })).toBe(
      MoveClassification.Inaccuracy
    );
  });

  it("is a blunder when it throws the game away", () => {
    expect(nameMove(FEN, "h2h3", lines, { cp: -700 })).toBe(
      MoveClassification.Blunder
    );
  });

  it("is a blunder when it allows checkmate", () => {
    expect(nameMove(FEN, "h2h3", lines, { mate: -3 })).toBe(
      MoveClassification.Blunder
    );
  });
});

describe("with checkmate in sight", () => {
  const FEN = "7k/8/8/8/8/8/4PP2/QR4K1 w - - 0 1";
  const nameWith = (mate: number, after: Score) =>
    nameMove(FEN, "g1g2", { a1a7: { mate }, g1g2: { cp: 1500 } }, after);

  it("is a miss to overlook a short one, however much is left", () => {
    expect(nameWith(2, { cp: 1500 })).toBe(MoveClassification.Mistake);
  });

  it("is only a good move to miss a longer one", () => {
    expect(nameWith(6, { cp: 1500 })).toBe(MoveClassification.Okay);
    expect(nameWith(12, { cp: 1500 })).toBe(MoveClassification.Excellent);
  });

  it("depends on how much longer it takes", () => {
    expect(nameWith(3, { mate: 2 })).toBe(MoveClassification.Best);
    expect(nameWith(3, { mate: 3 })).toBe(MoveClassification.Excellent);
    expect(nameWith(2, { mate: 4 })).toBe(MoveClassification.Okay);
    expect(nameWith(1, { mate: 2 })).toBe(MoveClassification.Mistake);
  });
});

it("calls a move that ties with the best one best too", () => {
  const fen = "4k3/pp6/8/8/8/2N5/PP6/4K3 w - - 0 1";
  const nameTied = (cp: number) =>
    nameMove(fen, "e1d2", { e1e2: { cp: 300 }, e1d2: { cp } }, { cp: 300 });
  expect(nameTied(290)).toBe(MoveClassification.Best);
  expect(nameTied(250)).toBe(MoveClassification.Excellent);
});

it("doesn't call losing a piece excellent, even in a decided game", () => {
  const fen = "7k/8/8/8/8/8/4PP2/QR4K1 w - - 0 1";
  const lines = { a1a7: { cp: 2200 } };
  expect(nameMove(fen, "g1g2", lines, { cp: 1800 })).toBe(
    MoveClassification.Okay
  );
  expect(nameMove(fen, "g1g2", lines, { cp: 2100 })).toBe(
    MoveClassification.Excellent
  );
});

it("keeps a named gambit as theory", () => {
  // The Tennison Gambit: 1. e4 d5 2. Nf3.
  const fen = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
  expect(nameMove(fen, "g1f3", { e4d5: { cp: 60 } }, { cp: -110 })).toBe(
    MoveClassification.Opening
  );
});

it("counts the moves on the way to a named opening as theory", () => {
  // Only the last position has a name, or none has.
  const [first, second, third] = [
    "rnbqkbnr/pppppppp/8/8/8/P7/1PPPPPPP/RNBQKBNR w KQkq - 0 1",
    "8/8/8/8/8/8/8/K1k5 b - - 0 1",
    `${openings[0].fen} w - - 0 2`,
  ];
  const nameFirst = (fens: string[]) =>
    getMovesClassification(
      fens.map(() => ({ lines: [toLine("b2b3", { cp: 20 }, 0)] })),
      ["a3a4", "c1c2"],
      fens
    )[1].moveClassification;
  expect(nameFirst([first, second, third])).toBe(MoveClassification.Opening);
  expect(nameFirst([first, second, second])).toBe(MoveClassification.Excellent);
});

describe("with the players' ratings", () => {
  const nameAt = (
    level: number | undefined,
    [fen, move, lines, after]: [string, string, Record<string, Score>, Score]
  ) => nameMove(fen, move, lines, after, undefined, level);

  /** The bishop pins the queen to the king, and is safe on e6. */
  const nameTactic = (level: number | undefined, answer: string[]) => {
    const fen =
      "2kr3r/1p1q4/p1np1np1/P1p1p1pp/2BNP1P1/2PP3P/1P2QP2/R4RK1 w - - 0 23";
    const move = "c4e6";
    const board = new Chess(fen);
    board.move(move);
    const after = { ...toLine(answer[0], { cp: 330 }, 0), pv: answer };
    return getMovesClassification(
      [
        {
          bestMove: move,
          lines: [toLine(move, { cp: 330 }, 0), toLine("g1h1", { cp: 160 }, 1)],
        },
        { lines: [after] },
      ],
      [move],
      [fen, board.fen()],
      { white: level }
    )[1].moveClassification;
  };

  it("makes a tactic that few would find brilliant for a new player", () => {
    const line = ["h5g4", "e6d7"];
    expect(nameTactic(900, line)).toBe(MoveClassification.Splendid);
    expect(nameTactic(2200, line)).toBe(MoveClassification.Perfect);
    expect(nameTactic(undefined, line)).toBe(MoveClassification.Perfect);
  });

  it("never makes a quiet move that wins nothing brilliant", () => {
    expect(nameTactic(900, ["c8b8"])).toBe(MoveClassification.Perfect);
  });

  it("doesn't praise what nearly anyone at that level finds", () => {
    // Taking a rook for a rook, where every other move loses.
    const trade: Parameters<typeof nameAt>[1] = [
      "3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      "d1d8",
      { d1d8: { cp: 0 }, g1f1: { cp: -900 } },
      { cp: 0 },
    ];
    expect(nameAt(2300, trade)).toBe(MoveClassification.Best);
  });

  it("makes a sacrifice that a strong player sees at once great", () => {
    // Taking on f3 with check, where every other move loses.
    const sacrifice: Parameters<typeof nameAt>[1] = [
      ROOK_SACRIFICE,
      "f8f3",
      { f8f3: { cp: -450 }, e7d7: { cp: 600 } },
      { cp: -500 },
    ];
    expect(nameAt(2500, sacrifice)).toBe(MoveClassification.Perfect);
    expect(nameAt(1200, sacrifice)).toBe(MoveClassification.Splendid);
  });
});
