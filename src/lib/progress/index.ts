import {
  connectAccounts,
  hasSignIn,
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
  connect: url && key ? () => connectAccounts(url, key) : undefined,
  hasSignIn,
  isReturning: isReturningFromSignIn,
  takeSignInError,
});

export type { Progress } from "./progress";
export type {
  Account,
  Json,
  LinkedAccount,
  PracticeResult,
  ProgressState,
  SaveStatus,
} from "./types";
