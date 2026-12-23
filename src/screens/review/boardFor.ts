import { Chess, type PieceSymbol, type Square } from "chess.js";
import type { GameAnalysis, GameRecord, MoveQuality } from "@/core";
import type { EngineScore } from "@/core/analysis";
import type { BoardProps } from "@/ui";
import { isMistake, moveLabel, moveNumber } from "./describe";
import { type Path, pathOf, type ReviewState } from "./reviewState";
import type { LineComment, LineOnBoard, MoveComment } from "./commentary";
import type { OwnVerdict } from "./useOwnMoves";

export interface ReviewBoard extends Pick<
  BoardProps,
  "fen" | "lastMove" | "quality" | "arrows" | "rings" | "missed"
> {
  /** For the control bar: "19. Qg3". */
  position: string;
  score: EngineScore;
  whiteWinChance: number;
}

const EVEN = { score: { cp: 20 }, whiteWinChance: 52 };

const ends = (uci: string) => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
});

const evaluate = (analysis: GameAnalysis | undefined, ply: number) => {
  const line = analysis?.positions[ply]?.lines[0];
  return line ? { score: line, whiteWinChance: line.whiteWinChance } : EVEN;
};

const evaluateLine = (line: LineOnBoard) => ({
  score: line,
  whiteWinChance: line.whiteWinChance,
});

/** The attack a bad move allowed, and the piece it hits. */
function threatOf({ headline }: MoveComment, reply: string | undefined) {
  if (!headline) return {};
  const { reason, squares } = headline;
  // Something missed isn't a threat, and drawing it would give it away.
  if (!reply || reason.kind.startsWith("missed")) return {};
  if (reason.kind === "betterMove") return {};
  const { from, to } = ends(reply);
  return {
    arrows: [{ from, to, kind: "threat" as const }],
    rings: squares.includes(to)
      ? [{ square: to, kind: "danger" as const }]
      : [],
  };
}

const ROLE = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
} as const satisfies Record<PieceSymbol, string>;

/**
 * The better move, and what it would have done, drawn on the board after the
 * one that was played. Pieces that have gone since are left out.
 */
function missedOn(
  fen: string,
  bestMove: string,
  line: LineOnBoard | undefined
): Pick<ReviewBoard, "missed" | "arrows" | "rings"> {
  const { from, to } = ends(bestMove);
  // The words come a moment later, and may be about another line.
  const best = line?.moves[0] === bestMove ? line : undefined;
  if (!best) return { missed: { from, to } };

  const now = new Chess(fen);
  const then = new Chess(best.boards[0].fen);
  const isStill = (square: Square) => {
    const [a, b] = [now.get(square), then.get(square)];
    return a?.type === b?.type && a?.color === b?.color;
  };
  const piece = then.get(to);
  const points = best.points.filter(
    (point) => isStill(point.to) && (point.from === to || isStill(point.from))
  );
  return {
    missed: {
      from,
      to,
      piece:
        piece && !now.get(to)
          ? {
              color: piece.color === "w" ? "white" : "black",
              type: ROLE[piece.type],
            }
          : undefined,
    },
    arrows: points.map((point) => ({ ...point, kind: "best" })),
    rings: points.map(({ to: square }) => {
      const target = then.get(square);
      const isAttacked = target && target.color !== piece?.color;
      return { square, kind: isAttacked ? "danger" : "hint" };
    }),
  };
}

/** The bar stays where it was until the engine has seen the new move. */
function latestScore(
  path: Path,
  verdictOn: (path: Path) => OwnVerdict | undefined,
  analysis: GameAnalysis | undefined
) {
  for (let step = path.step; step > 0; step--) {
    const verdict = verdictOn({ ...path, step });
    const line =
      verdict && verdict !== "failed" && verdict.positions[1].lines[0];
    if (line) return { score: line, whiteWinChance: line.whiteWinChance };
  }
  return evaluate(analysis, path.base);
}

/** Everything the board shows for the state the review is in. */
export function boardFor({
  game,
  analysis,
  comment,
  lines,
  lineComment,
  verdictOn,
  state: { ply, mode },
  fens,
  uciMoves,
  missed,
}: {
  game: GameRecord;
  analysis?: GameAnalysis;
  /** About the move at this ply, once it is written. */
  comment?: MoveComment;
  /** The lines that one can be played from. */
  lines?: LineOnBoard[];
  lineComment?: LineComment;
  /** What the engine found about the last of these moves. */
  verdictOn: (path: Path) => OwnVerdict | undefined;
  state: ReviewState;
  fens: string[];
  uciMoves: string[];
  /** The better move than the one at this ply, when it may be shown. */
  missed?: { bestMove: string; line?: LineOnBoard };
}): ReviewBoard {
  const line = mode.kind === "line" ? lines?.[mode.index] : undefined;
  if (mode.kind === "line" && line) {
    const { fen, from, to } = line.boards[mode.step];
    const reason = lineComment?.idea.reason;
    const guard = reason?.kind === "keepsGuard" ? reason : undefined;
    return {
      fen,
      lastMove: { from, to },
      arrows:
        guard && mode.step === 0
          ? [{ from: guard.guard.square, to: guard.square, kind: "best" }]
          : [],
      position: moveLabel(
        game,
        mode.base + (mode.path?.step ?? 0) + mode.step + 1,
        line.sans[mode.step]
      ),
      ...evaluateLine(line),
    };
  }

  const path = pathOf(mode);
  if (path) {
    const { base, moves, step } = path;
    const { fen, from, to, san } = moves[step - 1];
    const verdict = verdictOn(path);
    const judged = verdict !== "failed" ? verdict : undefined;
    const reply = judged?.positions[1].lines[0]?.moves[0];
    return {
      fen,
      lastMove: { from, to },
      quality: judged?.quality,
      position: moveLabel(game, base + step, san),
      ...latestScore(path, verdictOn, analysis),
      ...(judged &&
        isMistake(judged.quality) &&
        threatOf(judged.comment, reply)),
    };
  }

  if (mode.kind === "try") {
    const { tried } = mode;
    if (!tried) {
      return {
        fen: fens[ply - 1],
        lastMove: ply > 1 ? ends(uciMoves[ply - 2]) : undefined,
        position: `Before ${moveNumber(game, ply).number}`,
        ...evaluate(analysis, ply - 1),
      };
    }
    const { verdict } = tried;
    const best = verdict?.after.lines[0];
    const quality: MoveQuality | undefined =
      verdict && (verdict.explanation.found ? "best" : verdict.quality);
    return {
      fen: tried.fen,
      lastMove: tried,
      quality,
      arrows:
        best?.moves[0] && !verdict?.explanation.found
          ? [{ ...ends(best.moves[0]), kind: "threat" }]
          : [],
      position: moveLabel(game, ply, tried.san),
      ...(best
        ? { score: best, whiteWinChance: best.whiteWinChance }
        : evaluate(analysis, ply - 1)),
    };
  }

  if (ply === 0) {
    return { fen: fens[0], position: "Start", ...evaluate(analysis, 0) };
  }
  const quality = analysis?.moves[ply - 1].quality;
  const better = missed && missedOn(fens[ply], missed.bestMove, missed.line);
  const threat =
    comment &&
    isMistake(quality) &&
    threatOf(comment, analysis?.positions[ply].lines[0]?.moves[0]);
  // What the move allowed matters more than what the better one would do, and
  // both at once is too much to read.
  const drawn = threat && threat.arrows ? threat : better;
  return {
    fen: fens[ply],
    lastMove: ends(uciMoves[ply - 1]),
    quality,
    position: moveLabel(game, ply, game.moves[ply - 1]),
    ...evaluate(analysis, ply),
    missed: better?.missed,
    arrows: drawn?.arrows,
    rings: drawn?.rings,
  };
}
