import type { Square } from "chess.js";
import type { GameAnalysis, GameRecord, MoveQuality } from "@/core";
import type { EngineScore } from "@/core/analysis";
import type { BoardProps } from "@/ui";
import { isMistake, moveLabel, moveNumber } from "./describe";
import type { ReviewState } from "./reviewState";
import type { LineComment, MoveComment } from "./commentary";

export interface ReviewBoard extends Pick<
  BoardProps,
  "fen" | "lastMove" | "quality" | "arrows" | "rings" | "check"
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

/** The attack a bad move allowed, and the piece it hits. */
function threatOf(
  { headline: { reason, squares } }: MoveComment,
  reply: string | undefined
) {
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

/** Everything the board shows for the state the review is in. */
export function boardFor({
  game,
  analysis,
  comment,
  lineComment,
  state: { ply, mode },
  fens,
  uciMoves,
}: {
  game: GameRecord;
  analysis?: GameAnalysis;
  /** About the move at this ply, once it is written. */
  comment?: MoveComment;
  lineComment?: LineComment;
  state: ReviewState;
  fens: string[];
  uciMoves: string[];
}): ReviewBoard {
  const line = mode.kind === "line" ? comment?.lines[mode.index] : undefined;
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
      position: moveLabel(game, ply + mode.step, line.sans[mode.step]),
      score: line,
      whiteWinChance: line.whiteWinChance,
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
      verdict &&
      (verdict.explanation.found
        ? "best"
        : isMistake(verdict.quality)
          ? verdict.quality
          : "inaccuracy");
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
  return {
    fen: fens[ply],
    lastMove: ends(uciMoves[ply - 1]),
    quality,
    position: moveLabel(game, ply, game.moves[ply - 1]),
    ...evaluate(analysis, ply),
    ...(comment &&
      isMistake(quality) &&
      threatOf(comment, analysis?.positions[ply].lines[0]?.moves[0])),
  };
}
