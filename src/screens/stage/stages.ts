import type { StageDetails } from "@/lib/stats";

export type StageName = StageDetails["stage"];

export const STAGES: { id: StageName; title: string }[] = [
  { id: "opening", title: "Opening" },
  { id: "middlegame", title: "Middlegame" },
  { id: "endgame", title: "Endgame" },
];

export const isStage = (value: unknown): value is StageName =>
  STAGES.some(({ id }) => id === value);
