import type { ChessAccount } from "@/core";
import type { ToastOptions } from "@/ui";
import type { GameChecksState } from "../game-checks";
import { describeDay, describeTime } from "../game-words";
import { SITES } from "../sites";

const MINUTE = 60 * 1000;

export const UPDATE_FAILED: ToastOptions = {
  message:
    "Something went wrong in the app while getting new games. Reload the page and try again.",
  tone: "error",
};

/** "Asking Chess.com for new games…" */
export const describeAsking = (accounts: ChessAccount[]) => {
  const names = [...new Set(accounts.map(({ site }) => SITES[site].name))];
  return `Asking ${names.join(" and ")} for new games…`;
};

/** What came of "Get new games", in the words of its message. */
export const describeUpdate = (
  {
    newGames,
    answered,
    site,
    listedAt,
    retryAt,
  }: NonNullable<GameChecksState["lastUpdate"]>,
  { onSee, now = new Date() }: { onSee?: () => void; now?: Date } = {}
): ToastOptions => {
  const { name } = SITES[site];
  const found = `${newGames} new ${newGames === 1 ? "game" : "games"}`;

  if (!answered) {
    const problem = `${name} isn’t answering. Try again ${describeWait(retryAt, now)}.`;
    // Another account's site may have answered.
    return {
      message: newGames ? `${found}. ${problem}` : problem,
      tone: "error",
    };
  }
  if (newGames) {
    return {
      message: found,
      tone: "success",
      action: onSee && {
        label: newGames === 1 ? "See it" : "See them",
        onSelect: onSee,
      },
    };
  }
  // A game that ended after the site made its list can still be missing.
  if (listedAt && now.getTime() - Date.parse(listedAt) >= 2 * MINUTE) {
    return {
      message: `No new games yet. ${name} last updated its list ${describeWhen(listedAt, now)}. If one is missing, paste it in Review games.`,
    };
  }
  return { message: `No new games on ${name}`, tone: "success" };
};

const describeWhen = (listedAt: string, now: Date) => {
  const day = describeDay(listedAt, now);
  if (day === "today") return `at ${describeTime(listedAt)}`;
  return day === "yesterday" ? day : `on ${day}`;
};

const describeWait = (retryAt: number | undefined, now: Date) => {
  const minutes = Math.ceil(((retryAt ?? 0) - now.getTime()) / MINUTE);
  if (minutes < 1) return "in a moment";
  return `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
};
