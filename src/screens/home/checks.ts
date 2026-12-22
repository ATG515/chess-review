import type { ChessAccount } from "@/core";

/** What Home needs to know about the job that downloads and checks games. */
export interface ChecksState {
  phase:
    | "idle"
    | "collecting"
    | "checking"
    | "finishing"
    | "done"
    | "not-answering"
    | "failed";
  collected: number;
  toCheck: number;
  checked: number;
  /** Milliseconds since 1970. */
  retryAt?: number;
}

export interface Checks {
  getState(): ChecksState;
  watch(onChange: () => void): () => void;
  start(account: ChessAccount): unknown;
}
