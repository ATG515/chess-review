import type { AnalysisPreset } from "@/lib/engine/presets";
import type { GameAnalysis } from "./analysis";
import type { ChessAccount, GameId, GameRecord } from "./game";

/**
 * Where games and their analysis are kept, so that nothing is downloaded or
 * analysed twice. `src/lib/progress` provides it, in the browser and in the
 * user's account. Everything else uses only this interface.
 */
export interface GameStore {
  listGames(filter?: {
    account?: ChessAccount;
    /** The games of any of these. */
    accounts?: ChessAccount[];
    /** ISO dates: from is included, to is not. */
    from?: string;
    to?: string;
  }): Promise<GameRecord[]>;
  getGame(id: GameId): Promise<GameRecord | undefined>;
  saveGames(games: GameRecord[]): Promise<void>;
  /** Only a result made with the current ANALYSIS_VERSIONS. */
  getAnalysis(
    id: GameId,
    preset: AnalysisPreset
  ): Promise<GameAnalysis | undefined>;
  saveAnalysis(analysis: GameAnalysis): Promise<void>;
  /** Calls back after any save. Returns a function that stops it. */
  subscribe(onChange: (ids: GameId[]) => void): () => void;
}
