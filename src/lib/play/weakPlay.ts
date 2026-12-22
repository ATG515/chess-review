/**
 * Stockfish's own strength setting can't go low enough for the easiest levels.
 * For those, Stockfish still scores every legal move, and this picks one the
 * way a player of that rating would: usually a good move, sometimes a slip,
 * and now and then a blunder.
 *
 * The numbers were fitted to moves that people rated 600 to 2000 played in
 * rapid games on Chess.com. docs/PLAY_LEVELS.md has the method and results.
 */

/** Deeper searches see more than these players do, shallower ones too little. */
export const WEAK_PLAY_DEPTH = 5;

export interface MoveScore {
  /** In UCI form. */
  move: string;
  /** From the mover's side: centipawns, or moves to mate. */
  cp?: number;
  mate?: number;
}

/** The scores of the deepest search that covered every move. */
export const readMoveScores = (engineOutput: string[]): MoveScore[] => {
  const byDepth = new Map<number, Map<string, MoveScore>>();

  for (const line of engineOutput) {
    const match = line.match(
      / depth (\d+) .*? score (cp|mate) (-?\d+) .*? pv (\S+)/
    );
    if (!match || line.includes("bound")) continue;
    const [, depth, unit, value, move] = match;
    const scores = byDepth.get(Number(depth)) ?? new Map<string, MoveScore>();
    scores.set(move, { move, [unit]: Number(value) });
    byDepth.set(Number(depth), scores);
  }

  let best: MoveScore[] = [];
  for (const [, scores] of [...byDepth].sort(([a], [b]) => a - b)) {
    if (scores.size >= best.length) best = [...scores.values()];
  }
  return best;
};

export const chooseWeakMove = (
  scores: MoveScore[],
  {
    rating,
    lastMoveTo,
    random = Math.random,
  }: {
    rating: number;
    /** Where the player's last move landed. People rarely miss a recapture. */
    lastMoveTo?: string;
    random?: () => number;
  }
): string | undefined => {
  if (!scores.length) return undefined;

  const { care, carelessness, slipChance } = getHabits(rating);
  const values = scores.map(getValue);
  const best = Math.max(...values);

  const isSlip = random() < slipChance;
  const usual = isSlip ? care + carelessness : care;
  const tolerance = best > WON_VALUE ? usual * WON_CARE : usual;

  const weights = scores.map(({ move }, i) => {
    const isRecapture = move.slice(2, 4) === lastMoveTo;
    const appeal = isRecapture ? RECAPTURE_APPEAL : 0;
    return Math.exp(appeal - (best - values[i]) / tolerance);
  });

  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [i, weight] of weights.entries()) {
    left -= weight;
    if (left < 0) return scores[i].move;
  }
  return scores[values.indexOf(best)].move;
};

const RECAPTURE_APPEAL = 2.2;

/**
 * About a queen ahead. From there almost every move still wins, so the usual
 * habits would wander until the game is drawn. More care finishes it.
 */
const WON_VALUE = getValue({ move: "", cp: 900 });
const WON_CARE = 0.2;

/** In points of value (see getValue) that a move may lose and still be likely. */
const getHabits = (rating: number) => {
  const x = (rating - 1200) / 400;
  return {
    care: Math.exp(0.845 - 0.069 * x),
    carelessness: Math.exp(2.395 - 0.288 * x),
    slipChance: 1 / (1 + Math.exp(0.305 + 0.302 * x)),
  };
};

/**
 * How good a score is for the mover. Mostly the chance of winning, from 0 to
 * 100. That hardly changes once a side is far ahead, so a part that keeps
 * growing is added. Without it the computer would never finish a won game.
 */
function getValue({ cp, mate }: MoveScore): number {
  return getWinChance(cp, mate) + 0.245 * getLead(cp, mate);
}

function getWinChance(cp = 0, mate?: number): number {
  if (mate !== undefined) return mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}

function getLead(cp = 0, mate?: number): number {
  if (mate !== undefined) {
    return Math.sign(mate) * (100 - 0.5 * Math.min(Math.abs(mate), 40));
  }
  return Math.sign(cp) * 70 * (1 - Math.exp(-Math.abs(cp) / 1200));
}
