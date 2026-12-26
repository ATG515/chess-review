import type { LinkedAccount } from "@/lib/progress";
import { showProgress, showToast } from "@/ui";
import { gameChecks } from "../game-checks";
import { toAccountsKey } from "../sites";
import {
  describeAsking,
  describeUpdate,
  UPDATE_FAILED,
} from "./describeUpdate";

let isAsking = false;

/** Stays on the page, and says what it is doing and what came of it. */
export const getNewGames = (accounts: LinkedAccount[], onSee?: () => void) => {
  // The message of the first press is still there.
  if (isAsking) return;
  const before = gameChecks.getState();
  if (!gameChecks.start(accounts, { refresh: true })) {
    showToast({
      message:
        "Your games are still being downloaded. New ones come with them.",
    });
    return;
  }

  isAsking = true;
  const progress = showProgress(describeAsking(accounts));
  const stop = gameChecks.watch(() => {
    const state = gameChecks.getState();
    const isElsewhere =
      toAccountsKey(state.accounts ?? []) !== toAccountsKey(accounts);
    const isUpdated =
      state.lastUpdate && state.lastUpdate !== before.lastUpdate;
    const hasFailed =
      state.phase === "failed" || state.updateFailed !== before.updateFailed;
    if (!isElsewhere && !isUpdated && !hasFailed) return;

    stop();
    isAsking = false;
    // Logged out, or looking at another account.
    if (isElsewhere) progress.close();
    else if (isUpdated) {
      progress.finish(describeUpdate(state.lastUpdate!, { onSee }));
    } else progress.finish(UPDATE_FAILED);
  });
};
