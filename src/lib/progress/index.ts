import {
  connectAccounts,
  hasSignIn,
  isGoogleOn,
  isReturningFromSignIn,
  takeSignInError,
} from "./account";
import { Progress } from "./progress";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * The player's saved progress. See README.md in this folder for how screens use
 * it. Only use it in the browser: there is nothing to read on the server.
 */
export const progress = new Progress({
  ...(url &&
    key && {
      connect: () => connectAccounts(url, key),
      canSignIn: () => isGoogleOn(url, key),
    }),
  hasSignIn,
  isReturning: isReturningFromSignIn,
  takeSignInError,
});

export type { EndgameProgress } from "./endgames";
export { dueAt } from "./openings";
export type { OpeningProgress, PractisedBranch } from "./openings";
export type { Progress } from "./progress";
export type {
  Account,
  Json,
  LabelCorrection,
  LinkedAccount,
  PracticeResult,
  ProgressState,
  SaveStatus,
} from "./types";
