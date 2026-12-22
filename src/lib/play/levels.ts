import type { LevelId } from "./types";

export type LevelStrength =
  /** Our own weakening. See weakPlay.ts. */
  | { type: "weakened"; rating: number }
  /** Stockfish's own strength setting, which starts at 1320. */
  | { type: "engineElo"; elo: number; nodes: number; maxMs: number }
  /** Everything the engine has, within a fixed amount of work. */
  | { type: "full"; nodes: number; maxMs: number };

export interface Level {
  id: LevelId;
  name: string;
  /** Shown to the player. */
  rating: number;
  strength: LevelStrength;
}

/** Enough for the engine's 2000 and below, and quick on a phone. */
const LIMITED = { nodes: 20_000, maxMs: 1_000 };

export const LEVELS: readonly Level[] = [
  {
    id: "beginner",
    name: "Beginner",
    rating: 600,
    strength: { type: "weakened", rating: 600 },
  },
  {
    id: "casual",
    name: "Casual",
    rating: 800,
    strength: { type: "weakened", rating: 800 },
  },
  {
    id: "evenMatch",
    name: "Even match",
    rating: 1040,
    strength: { type: "engineElo", elo: 1400, ...LIMITED },
  },
  {
    id: "tough",
    name: "Tough",
    rating: 1320,
    strength: { type: "engineElo", elo: 1600, ...LIMITED },
  },
  {
    id: "expert",
    name: "Expert",
    rating: 2000,
    strength: { type: "engineElo", elo: 2000, ...LIMITED },
  },
  {
    id: "unbeatable",
    name: "Unbeatable",
    rating: 3190,
    strength: { type: "full", nodes: 1_000_000, maxMs: 1_500 },
  },
];

/** It throws if there is no such level. */
export const getLevel = (id: LevelId): Level => {
  const level = LEVELS.find((candidate) => candidate.id === id);
  if (!level) throw new Error(`Unknown level: ${id}`);
  return level;
};
