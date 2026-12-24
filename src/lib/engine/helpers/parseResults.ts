import { formatUciPv } from "@/lib/chess";
import { LineEval, PositionEval } from "@/types/eval";

export const parseEvaluationResults = (
  results: string[],
  fen: string
): PositionEval => {
  const parsedResults: PositionEval = {
    lines: [],
  };
  const tempResults: Record<string, LineEval> = {};

  for (const result of results) {
    if (result.startsWith("bestmove")) {
      const bestMove = getResultProperty(result, "bestmove");
      if (bestMove) {
        parsedResults.bestMove = bestMove;
      }
    }

    if (result.startsWith("info")) {
      // A bound is only a limit on the score, not the score itself.
      if (result.includes(" lowerbound") || result.includes(" upperbound")) {
        continue;
      }

      const pv = getResultPv(result, fen);
      const multiPv = getResultProperty(result, "multipv");
      const depth = getResultProperty(result, "depth");
      if (!pv || !multiPv || !depth) continue;

      if (
        tempResults[multiPv] &&
        parseInt(depth) < tempResults[multiPv].depth
      ) {
        continue;
      }

      const cp = getResultProperty(result, "cp");
      const mate = getResultProperty(result, "mate");

      // Lines swap places while the engine thinks, and the search can stop
      // halfway through. The line that this move held before then takes the
      // one that is pushed out, so that no move is in the list twice.
      const held = Object.keys(tempResults).find(
        (place) => place !== multiPv && tempResults[place].pv[0] === pv[0]
      );
      if (held) {
        const pushedOut = tempResults[multiPv];
        if (pushedOut) {
          tempResults[held] = { ...pushedOut, multiPv: parseInt(held) };
        } else {
          delete tempResults[held];
        }
      }

      tempResults[multiPv] = {
        pv,
        cp: cp ? parseInt(cp) : undefined,
        mate: mate ? parseInt(mate) : undefined,
        depth: parseInt(depth),
        multiPv: parseInt(multiPv),
      };
    }
  }

  parsedResults.lines = Object.values(tempResults).sort(
    (a, b) => a.multiPv - b.multiPv
  );

  const whiteToPlay = fen.split(" ")[1] === "w";
  if (!whiteToPlay) {
    parsedResults.lines = parsedResults.lines.map((line) => ({
      ...line,
      cp: line.cp ? -line.cp : line.cp,
      mate: line.mate ? -line.mate : line.mate,
    }));
  }

  return parsedResults;
};

/**
 * Puts the line of a deeper search first. The other lines keep the scores they
 * had, for comparing the best move with the next best.
 */
export const addDeeperLine = (
  { lines }: PositionEval,
  deeper: PositionEval
): PositionEval => ({
  bestMove: deeper.bestMove,
  lines: [
    ...deeper.lines,
    ...lines.filter(({ pv }) => pv[0] !== deeper.lines[0]?.pv[0]),
  ].map((line, at) => ({ ...line, multiPv: at + 1 })),
});

export const sortLines = (a: LineEval, b: LineEval): number => {
  if (a.mate !== undefined && b.mate !== undefined) {
    if (a.mate > 0 && b.mate < 0) return -1;
    if (a.mate < 0 && b.mate > 0) return 1;
    return a.mate - b.mate;
  }

  if (a.mate !== undefined) {
    return -a.mate;
  }

  if (b.mate !== undefined) {
    return b.mate;
  }

  return (b.cp ?? 0) - (a.cp ?? 0);
};

export const getResultProperty = (
  result: string,
  property: string
): string | undefined => {
  const splitResult = result.split(" ");
  const propertyIndex = splitResult.indexOf(property);

  if (propertyIndex === -1 || propertyIndex + 1 >= splitResult.length) {
    return undefined;
  }

  return splitResult[propertyIndex + 1];
};

const getResultPv = (result: string, fen: string): string[] | undefined => {
  const splitResult = result.split(" ");
  const pvIndex = splitResult.indexOf("pv");

  if (pvIndex === -1 || pvIndex + 1 >= splitResult.length) {
    return undefined;
  }

  const rawPv = splitResult.slice(pvIndex + 1);
  return formatUciPv(fen, rawPv);
};
