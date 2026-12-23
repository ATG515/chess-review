import type { GameAnalysis, GameRecord, MoveQuality, Side } from "@/core";
import { outcomeForUser } from "@/core";

const TIME_CLASS: Record<GameRecord["timeClass"], string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapid",
  classical: "Classical",
  daily: "Daily",
  untimed: "No clock",
};

const OUTCOME = { win: "Won", loss: "Lost", draw: "Draw" };

/** The side at the bottom. White, for a game between other people. */
export const nearSide = (game: GameRecord): Side => game.userSide ?? "white";

export const otherSide = (side: Side): Side =>
  side === "white" ? "black" : "white";

export const playerName = (game: GameRecord, side: Side) =>
  side === game.userSide ? "You" : game[side].name;

export function titleOf(game: GameRecord): string {
  const near = nearSide(game);
  return `${playerName(game, near)} vs. ${playerName(game, otherSide(near))}`;
}

/** "Rapid · Giuoco Pianissimo · Lost" */
export function subtitleOf(game: GameRecord, short = false): string {
  const outcome = outcomeForUser(game);
  return [
    TIME_CLASS[game.timeClass],
    !short && game.opening?.name,
    outcome && OUTCOME[outcome],
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Where a ply is in the game: its move number, and whether Black plays it. */
export function moveNumber(
  game: Pick<GameRecord, "startFen">,
  ply: number
): { number: number; black: boolean } {
  const [, turn = "w", , , , first = "1"] = game.startFen?.split(" ") ?? [];
  const index = ply - 1 + (turn === "b" ? 1 : 0);
  return {
    number: Number(first) + Math.floor(index / 2),
    black: index % 2 === 1,
  };
}

/** "19. Qg3" for White, "19… Qxa1+" for Black. */
export function moveLabel(
  game: Pick<GameRecord, "startFen">,
  ply: number,
  san: string
): string {
  const { number, black } = moveNumber(game, ply);
  return `${number}${black ? "…" : "."} ${san}`;
}

/** Seconds each side had left once this ply was played. */
export function clocksAt(
  game: Pick<GameRecord, "clocks" | "timeControl" | "startFen">,
  ply: number
): Partial<Record<Side, number>> {
  const { clocks } = game;
  if (!clocks?.length) return {};
  // "600" or "180+2". Daily games ("1/86400") have no clock worth showing.
  const start = /^\d+/.exec(game.timeControl)?.[0];
  const initial =
    start && !game.timeControl.includes("/") ? Number(start) : undefined;
  const latest = (side: Side) => {
    for (let p = ply; p > 0 && p > ply - 2; p--) {
      if (moveNumber(game, p).black === (side === "black"))
        return clocks[p - 1];
    }
    return initial;
  };
  return { white: latest("white"), black: latest("black") };
}

export const isMistake = (quality: MoveQuality | undefined) =>
  quality === "inaccuracy" || quality === "mistake" || quality === "blunder";

/** The engine had a better move, even if this one was fine. */
export const couldBeBetter = (quality: MoveQuality | undefined) =>
  isMistake(quality) || quality === "good" || quality === "excellent";

/** Marks in the move list: only what is worth a look. */
const NOTABLE: MoveQuality[] = [
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "blunder",
  "book",
];
export const notable = (quality: MoveQuality | undefined) =>
  quality && NOTABLE.includes(quality) ? quality : undefined;

const GRAPH_MOMENTS: MoveQuality[] = [
  "brilliant",
  "great",
  "mistake",
  "blunder",
];

export const momentsOf = (analysis: GameAnalysis) =>
  analysis.moves.filter(({ quality }) => GRAPH_MOMENTS.includes(quality));

/** The player's next mistake worth trying again, or none. */
export function nextKeyMoment(
  game: GameRecord,
  analysis: GameAnalysis,
  after: number
): number | undefined {
  return analysis.moves.find(
    ({ ply, side, quality }) =>
      ply > after &&
      (game.userSide === null || side === game.userSide) &&
      (quality === "mistake" || quality === "blunder")
  )?.ply;
}

export function countQualities(analysis: GameAnalysis, side: Side) {
  const counts: Partial<Record<MoveQuality, number>> = {};
  for (const move of analysis.moves) {
    if (move.side !== side) continue;
    counts[move.quality] = (counts[move.quality] ?? 0) + 1;
  }
  return counts;
}

/**
 * Splits a sentence over the headline's two lines, at a natural pause near the
 * middle: "You left your rook" and "unguarded." Short sentences stay whole.
 */
export function splitHeadline(text: string): {
  first: string;
  second?: string;
} {
  const words = text.split(" ");
  if (words.length < 4) return { first: text };

  const pause =
    /^(and|but|so|because|with|without|from|to|on|in|for|where|when|which|who|that|before|after|while|than)$/;
  const middle = words.length / 2;
  let split = words.length - 1;
  let distance = Infinity;
  for (let i = 2; i < words.length - 1; i++) {
    const afterComma = /[,.;:]$/.test(words[i - 1]);
    if (!afterComma && !pause.test(words[i])) continue;
    const from = Math.abs(i - middle) - (afterComma ? 1 : 0);
    if (from < distance) [split, distance] = [i, from];
  }
  return {
    first: words.slice(0, split).join(" "),
    second: words.slice(split).join(" "),
  };
}
