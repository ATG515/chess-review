import { useCallback, useEffect, useMemo, useState } from "react";
import type { GameAnalysis, GameRecord, MoveQuality } from "@/core";
import { type LabelCorrection, progress } from "@/lib/progress";
import { showToast } from "@/ui";

export interface LabelCorrections {
  /** What the player would call each move they disagreed about, by ply. */
  yours: ReadonlyMap<number, MoveQuality>;
  /** Without a quality, the correction is taken back. */
  correct: (ply: number, quality?: MoveQuality) => void;
}

/**
 * The labels of this game that the player says are wrong. They change nothing
 * in the review or the statistics. They are examples to test the rules with.
 */
export function useLabelCorrections(
  { id: gameId, white, black }: GameRecord,
  analysis: GameAnalysis | undefined,
  { fens, uciMoves }: { fens: string[]; uciMoves: string[] }
): LabelCorrections {
  const [yours, setYours] = useState<ReadonlyMap<number, MoveQuality>>(
    new Map()
  );

  useEffect(() => {
    let isGone = false;
    progress.listLabelCorrections(gameId).then((saved) => {
      if (isGone) return;
      // One made while these were loading is the newer one.
      setYours(
        (now) =>
          new Map([...saved.map((c) => [c.ply, c.yours] as const), ...now])
      );
    }, console.error);
    return () => {
      isGone = true;
    };
  }, [gameId]);

  const show = useCallback(
    (ply: number, quality: MoveQuality | undefined) =>
      setYours((now) => {
        const next = new Map(now);
        if (quality) next.set(ply, quality);
        else next.delete(ply);
        return next;
      }),
    []
  );

  const correct = useCallback(
    (ply: number, quality?: MoveQuality) => {
      const move = analysis?.moves[ply - 1];
      if (!move) return;
      const before = yours.get(ply);
      const { rating } = { white, black }[move.side];
      const correction: LabelCorrection = {
        gameId,
        ply,
        ours: move.quality,
        yours: quality ?? move.quality,
        fen: fens[ply - 1],
        move: uciMoves[ply - 1],
        ...(rating !== undefined && { rating }),
        correctedAt: new Date().toISOString(),
      };
      show(ply, quality);
      const saving = quality
        ? progress.saveLabelCorrection(correction)
        : progress.removeLabelCorrection(correction);
      saving.catch((error: unknown) => {
        console.error(error);
        show(ply, before);
        showToast({ message: "We couldn’t save that", tone: "error" });
      });
    },
    [analysis, black, fens, gameId, show, uciMoves, white, yours]
  );

  return useMemo(() => ({ yours, correct }), [yours, correct]);
}
