import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import type { AnalysedPosition, EngineLine, MoveQuality } from "@/core";
import {
  explainLine,
  explainLineStep,
  explainMove,
  explainTry,
  GameToExplain,
  getHint,
  pickPracticeMoves,
} from ".";
import sampleGame from "./fixtures/sampleGame.json";

/** A real 26-move game, read by the app's own engine with "standard". */
const game = sampleGame as unknown as GameToExplain;

/** 19. Qg3, the mistake that lost the rook. */
const QG3 = 37;

type Score = { cp: number } | { mate: number };

const toLine = (fen: string, sans: string, score: Score): EngineLine => {
  const chess = new Chess(fen);
  const moves = sans
    .split(" ")
    .filter(Boolean)
    .map((san) => chess.move(san).lan);
  const cp = "cp" in score ? score.cp : score.mate > 0 ? 1000 : -1000;
  const whiteWinChance = 100 / (1 + Math.exp(-0.00368208 * cp));
  return { moves, depth: 20, whiteWinChance, ...score };
};

/** One move with the engine's lines written by hand. */
const single = (setup: {
  fen: string;
  played: string;
  quality: MoveQuality;
  best: string;
  reply?: string;
  before?: Score;
  after?: Score;
  userSide?: "white" | "black" | null;
}): GameToExplain => {
  const { fen, played, quality, best, reply = "" } = setup;
  const chess = new Chess(fen);
  const move = chess.move(played);
  const white = move.color === "w";
  const before = toLine(fen, best, setup.before ?? { cp: 0 });
  const after = toLine(chess.fen(), reply, setup.after ?? { cp: 0 });
  const own = (chance: number) => (white ? chance : 100 - chance);
  return {
    fens: [fen, chess.fen()],
    uciMoves: [move.lan],
    userSide:
      setup.userSide === undefined
        ? white
          ? "white"
          : "black"
        : setup.userSide,
    analysis: {
      gameId: "pgn:test",
      preset: "standard",
      version: 1,
      analysedAt: "2026-12-22T00:00:00.000Z",
      positions: [{ lines: [before] }, { lines: [after] }],
      moves: [
        {
          ply: 1,
          side: white ? "white" : "black",
          quality,
          winChanceBefore: own(before.whiteWinChance),
          winChanceAfter: own(after.whiteWinChance),
        },
      ],
      accuracy: { white: 0, black: 0 },
    },
  };
};

describe("the headline for a move in the sample game", () => {
  it.each([
    [1, "Your pawn takes space in the centre."],
    [5, "Your bishop eyes f7."],
    [16, "Black pins the knight to the queen."],
    [20, "Black castles to keep the king safe."],
    [24, "Now you can trap Black’s knight."],
    [25, "You trap the knight."],
    [27, "You take back on e4."],
    [29, "You win a knight."],
    [34, "Black trades rooks."],
    [QG3, "You left your rook unguarded."],
    [38, "Black wins a rook."],
    [39, "Your bishop blocks the check."],
    [49, "Your queen was guarding f1, where Black can now checkmate."],
    [51, "Your only move."],
    [52, "Checkmate."],
  ])("ply %i: %s", (ply, text) => {
    expect(explainMove(game, ply).text).toBe(text);
  });

  it("marks the squares it talks about and groups the mistake", () => {
    const { squares, theme } = explainMove(game, QG3);
    expect(squares).toContain("a1");
    expect(theme).toBe("leftSomething");
  });

  it("goes by colour when the user didn't play", () => {
    const text = explainMove({ ...game, userSide: null }, QG3).text;
    expect(text).toBe("White left the rook unguarded.");
  });

  it("can call the opponent they", () => {
    const text = explainMove(game, 34, { opponentAsThey: true }).text;
    expect(text).toBe("They trade rooks.");
  });

  it("is always one short sentence", () => {
    game.uciMoves.forEach((_, i) => {
      const { text } = explainMove(game, i + 1);
      expect(text).toMatch(/^[A-Za-h][^.?]*[.?]$/);
      expect(text.length).toBeLessThanOrEqual(65);
      expect(text).not.toMatch(/undefined|\[object/);
    });
  });
});

describe("why a move was bad", () => {
  it("sees a piece put where it can be taken", () => {
    const fen = "4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1";
    const { text } = explainMove(
      single({
        fen,
        played: "Ne5",
        quality: "blunder",
        best: "Ke2",
        reply: "dxe5",
        before: { cp: 200 },
        after: { cp: -200 },
      }),
      1
    );
    expect(text).toBe("You put your knight where Black can take it.");
  });

  it("sees a protected pawn taken by a queen", () => {
    const fen = "4k3/8/3p4/4p3/8/8/4Q3/4K3 w - - 0 1";
    const { text } = explainMove(
      single({
        fen,
        played: "Qxe5+",
        quality: "blunder",
        best: "Kd2",
        reply: "dxe5",
        before: { cp: 600 },
        after: { cp: -300 },
      }),
      1
    );
    expect(text).toBe("The pawn on e5 was protected, so Black can take back.");
  });

  it("sees a fork coming", () => {
    // After 1. Ke1, Nc2+ hits the king and the rook on a1.
    const fen = "4k3/8/8/8/3n4/8/3K4/R7 w - - 0 1";
    const { text, theme } = explainMove(
      single({
        fen,
        played: "Ke1",
        quality: "blunder",
        best: "Kd3 Nb3",
        reply: "Nc2+ Kd2 Nxa1",
        before: { cp: 200 },
        after: { cp: -300 },
      }),
      1
    );
    expect(text).toBe("Now Black can attack the king and rook together.");
    expect(theme).toBe("tactic");
  });

  it("sees a checkmate that was missed, and hides it in the hint", () => {
    const missed = single({
      fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
      played: "Kf1",
      quality: "blunder",
      best: "Ra8#",
      reply: "g6",
      before: { mate: 1 },
      after: { cp: 500 },
    });
    expect(explainMove(missed, 1).text).toBe(
      "You missed a checkmate in one move."
    );
    expect(getHint(missed, 1).text).toBe("There is a checkmate to find.");
  });

  it("sees stalemate", () => {
    const { text } = explainMove(
      single({
        fen: "7k/8/8/6Q1/8/8/8/K7 w - - 0 1",
        played: "Qg6",
        quality: "blunder",
        best: "Kb2",
        before: { cp: 900 },
      }),
      1
    );
    expect(text).toBe("That is stalemate, so the game is a draw.");
  });

  it("does not blame a trade that costs nothing", () => {
    // The engine's line trades queens. Nothing was left hanging.
    const { reason } = explainMove(
      single({
        fen: "3qk3/pppp1ppp/8/8/8/8/PPPP1PPP/3QK3 w - - 0 1",
        played: "h3",
        quality: "inaccuracy",
        best: "Qe2+ Qe7",
        reply: "Qe7+ Qe2 Qxe2+ Kxe2",
        after: { cp: -60 },
      }),
      1
    );
    expect(reason.kind).toBe("betterMove");
  });

  it("falls back to the better move when the cause isn't clear", () => {
    expect(explainMove(game, 21).text).toBe("Qd2 was better here.");
  });
});

describe("the top lines", () => {
  it("says what the best line keeps safe", () => {
    expect(explainLine(game, QG3, 0).text).toBe(
      "Your queen stays and protects the rook. This line gives up material, but you are well ahead."
    );
  });

  it("marks where a piece in danger went, not where it was", () => {
    // 19. Nd2, away from the bishop on g4.
    const { text, squares } = explainLineStep(game, QG3, 1, 0);
    expect(text).toBe("Your knight gets out of danger.");
    expect(squares).toEqual(["d2"]);
  });

  it("ends a line by saying how the game stands", () => {
    const { moves } = game.analysis.positions[QG3 - 1].lines[0];
    expect(explainLineStep(game, QG3, 0, moves.length - 1).text).toBe(
      "Black attacks the bishop. You are well ahead."
    );
  });

  it("covers the lines on the board after the last move", () => {
    const short: GameToExplain = {
      ...game,
      fens: game.fens.slice(0, QG3),
      uciMoves: game.uciMoves.slice(0, QG3 - 1),
    };
    expect(explainLine(short, QG3, 1).text).toMatch(
      /^Your knight gets out of danger\. /
    );
    expect(explainLineStep(short, QG3, 1, 0).text).toBe(
      "Your knight gets out of danger."
    );
  });

  it("explains one move without the rest of its game", () => {
    const alone = {
      fens: game.fens.slice(QG3 - 1, QG3 + 1),
      uciMoves: [game.uciMoves[QG3 - 1]],
      userSide: game.userSide,
      analysis: {
        ...game.analysis,
        positions: game.analysis.positions.slice(QG3 - 1, QG3 + 1),
        moves: [game.analysis.moves[QG3 - 1]],
      },
    };
    expect(explainMove(alone, 1).text).toBe(explainMove(game, QG3).text);
    expect(explainLine(alone, 2, 0).text).toBe(
      explainLine(game, QG3 + 1, 0).text
    );
  });

  // Every move of every line: far more than a screen ever asks for at once.
  it("has something to say about every line of the game", () => {
    game.uciMoves.forEach((_, i) => {
      game.analysis.positions[i].lines.forEach(({ moves }, index) => {
        const notes = [
          explainLine(game, i + 1, index),
          ...moves.map((_move, step) =>
            explainLineStep(game, i + 1, index, step)
          ),
        ];
        for (const { text } of notes) {
          expect(text).toMatch(/^[A-Za-h][^.?]*[.?]( [A-Z][^.?]*\.)?$/);
          expect(text).not.toContain("solid move");
        }
      });
    });
  }, 60_000);
});

describe("try the best move", () => {
  const { positions } = game.analysis;
  const [best] = positions[QG3 - 1].lines;

  it("hints without naming the move", () => {
    expect(getHint(game, QG3).text).toBe(
      "Which piece can move without leaving a1 unprotected?"
    );
    game.uciMoves.forEach((_, i) => {
      const line = positions[i].lines[0];
      const san = new Chess(game.fens[i]).move(line.moves[0]).san;
      expect(getHint(game, i + 1).text).not.toContain(san);
    });
  });

  it("accepts the best move and says why", () => {
    const after = { lines: [{ ...best, moves: best.moves.slice(1) }] };
    const result = explainTry(game, QG3, best.moves[0], after);
    expect(result.found).toBe(true);
    expect(result.text).toBe("Your queen stays and protects the rook.");
  });

  it("says why another move falls short", () => {
    // 19. h3 lets Black break up the pawns in front of the king.
    const fen = new Chess(game.fens[QG3 - 1]);
    fen.move("h3");
    const after: AnalysedPosition = {
      lines: [toLine(fen.fen(), "Bxf3 gxf3 Qxf3", { cp: 190 })],
    };
    const result = explainTry(game, QG3, "h2h3", after);
    expect(result.found).toBe(false);
    expect(result.text).toBe("Black can take on f3 and open up your king.");
  });

  it("sees the king being opened up", () => {
    const { text, theme } = explainMove(
      single({
        fen: "r5k1/ppp2pp1/3p1q1p/3P4/6b1/2PB1N2/P1P2PPP/R3Q1K1 w - - 0 1",
        played: "a3",
        quality: "mistake",
        best: "Nd2",
        reply: "Bxf3 gxf3",
        before: { cp: 200 },
        after: { cp: 0 },
      }),
      1
    );
    expect(text).toBe("Black can take on f3 and open up your king.");
    expect(theme).toBe("weakened");
  });

  it("doesn't count the game's own good move as a better one", () => {
    const ply = game.uciMoves.findIndex((move, i) => {
      const best = game.analysis.positions[i].lines[0]?.moves[0];
      return best && move !== best;
    });
    const after = game.analysis.positions[ply];
    const result = explainTry(game, ply + 1, game.uciMoves[ply], {
      ...after,
      lines: [{ ...after.lines[0], moves: [] }],
    });
    expect(result.found).toBe(false);
  });

  it("never names the better move after a wrong try", () => {
    const after = positions[21];
    const result = explainTry(game, 21, game.uciMoves[20], after);
    expect(result).toMatchObject({
      found: false,
      text: "There is a stronger move.",
    });
  });
});

describe("practice moves", () => {
  it("picks the user's costly mistakes, biggest first", () => {
    const picked = pickPracticeMoves([game]);
    expect(picked[0]).toMatchObject({
      ply: QG3,
      playedSan: "Qg3",
      side: "white",
      fen: game.fens[QG3 - 1],
    });
    expect(picked[0].whyBad.text).toBe("You left your rook unguarded.");
    expect(picked.every(({ side }) => side === "white")).toBe(true);
    expect(picked.every((move) => move.winChanceLost >= 10)).toBe(true);
  });

  it("picks nothing from games the user didn't play", () => {
    expect(pickPracticeMoves([{ ...game, userSide: null }])).toEqual([]);
  });

  it("prefers different games over a second mistake in one", () => {
    const second = {
      ...game,
      analysis: { ...game.analysis, gameId: "pgn:second" as const },
    };
    const ids = pickPracticeMoves([game, second], 2).map((m) => m.gameId);
    expect(new Set(ids).size).toBe(2);
  });
});
