import { MoveClassification } from "./types/enums";

export const MAIN_THEME_COLOR = "#3B9AC6";
export const LINEAR_PROGRESS_BAR_COLOR = "#3B9AC6";

export const CLASSIFICATION_COLORS: Record<MoveClassification, string> = {
  [MoveClassification.Opening]: "#dbac86",
  [MoveClassification.Forced]: "#dbac86",
  [MoveClassification.Splendid]: "#19d4af",
  [MoveClassification.Perfect]: "#3894eb",
  [MoveClassification.Best]: "#22ac38",
  [MoveClassification.Excellent]: "#22ac38",
  [MoveClassification.Okay]: "#74b038",
  [MoveClassification.Inaccuracy]: "#f2be1f",
  [MoveClassification.Mistake]: "#e69f00",
  [MoveClassification.Blunder]: "#df5353",
};

export const ENGINE_LABEL = "Stockfish 19";

export const PIECE_SETS = [
  "cburnett",
  "celtic",
  "chessnut",
  "fantasy",
  "firi",
  "kiwen-suwi",
  "letter",
  "merida",
  "mpchess",
  "pirouetti",
  "pixel",
  "rhosgfx",
  "shapes",
  "spatial",
] as const satisfies string[];
