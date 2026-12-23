import { useEffect, useState } from "react";
import type { AnalysedPosition, MoveQuality } from "@/core";
import type { MoveComment, OwnMove } from "./commentary";
import type { Path } from "./reviewState";
import type { Ask } from "./useCommentary";
import type { Judge } from "./useGameAnalysis";

/** What the engine found about a move that isn't in the game. */
export type OwnVerdict =
  | {
      quality: MoveQuality;
      positions: [AnalysedPosition, AnalysedPosition];
      comment: MoveComment;
    }
  | "failed";

const moveAt = (fens: string[], { base, moves, step }: Path) => {
  const { uci, fen } = moves[step - 1];
  const before = step > 1 ? moves[step - 2].fen : fens[base];
  return { key: `${before} ${uci}`, before, uci, after: fen };
};

/** A judged move, in the form that questions about it need. */
export function ownMoveOn(
  path: Path,
  fens: string[],
  verdict: OwnVerdict | undefined
): OwnMove | undefined {
  if (!verdict || verdict === "failed") return undefined;
  const { quality, positions } = verdict;
  const { before, after, uci } = moveAt(fens, path);
  return { fens: [before, after], uci, quality, positions };
}

/** Judges the own move on the board, and remembers the ones before it. */
export function useOwnMoves({
  path,
  fens,
  judge,
  ask,
  ready,
}: {
  path: Path | undefined;
  fens: string[];
  judge: Judge;
  ask: Ask;
  /** The words need the game's own analysis first. */
  ready: boolean;
}) {
  const [verdicts, setVerdicts] = useState<Record<string, OwnVerdict>>({});
  const move = path && moveAt(fens, path);
  const { key, before, uci, after } = move ?? {};
  const waiting = ready && key !== undefined && !verdicts[key];

  useEffect(() => {
    if (!waiting || !key || !before || !uci || !after) return;
    let wanted = true;
    const run = async () => {
      const found = await judge(before, uci, () => wanted);
      if (!found) return;
      const { quality } = found;
      const positions: [AnalysedPosition, AnalysedPosition] = [
        found.before,
        found.after,
      ];
      const comment = await ask("own", {
        fens: [before, after],
        uci,
        quality,
        positions,
      });
      setVerdicts((known) => ({
        ...known,
        [key]: { quality, positions, comment },
      }));
    };
    run().catch(() => {
      if (wanted) setVerdicts((known) => ({ ...known, [key]: "failed" }));
    });
    return () => {
      wanted = false;
    };
  }, [waiting, key, before, uci, after, judge, ask]);

  /** Undefined while the engine is still looking at it. */
  return (of: Path | undefined): OwnVerdict | undefined =>
    of && verdicts[moveAt(fens, of).key];
}
