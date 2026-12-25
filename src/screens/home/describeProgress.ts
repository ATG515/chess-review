import type { GameChecksState } from "../game-checks";
import { nameWait } from "../waits";

const MINUTE = 60_000;

/** In whole minutes, or undefined while nobody can tell. */
const getMinutesLeft = ({ msLeft }: GameChecksState) =>
  msLeft === undefined ? undefined : Math.ceil(msLeft / MINUTE);

/** Shorter waits than this aren't worth leaving for. */
const WORTH_LEAVING = 3;

/**
 * How long it takes, and what to do meanwhile. The games are checked in the
 * player's own browser. On a computer that goes on behind other tabs. A phone
 * pauses it as soon as the app is out of sight. Closing it pauses it on both.
 */
export const describeWait = (
  state: GameChecksState,
  isMobile: boolean
): { title: string; body: string } => {
  if (state.phase !== "checking") {
    return state.phase === "finishing"
      ? { title: "Almost ready.", body: "Your patterns appear here." }
      : {
          title: "We check every move next.",
          body: "You can review a game as soon as it’s here.",
        };
  }

  const minutes = getMinutesLeft(state);
  const title =
    minutes === undefined
      ? "Working out how long this takes."
      : `Ready in ${nameWait(minutes)}.`;
  if (minutes !== undefined && minutes < WORTH_LEAVING) {
    return { title, body: "Your patterns appear here." };
  }
  if (state.isAgain) {
    return {
      title,
      body: `We check more closely now, so your games are read once more. ${
        isMobile ? "This pauses when you leave the app." : "Keep this tab open."
      }`,
    };
  }
  return {
    title,
    body: isMobile
      ? "Review a game meanwhile. This pauses when you leave the app."
      : "Review a game meanwhile, or come back later. Keep this tab open.",
  };
};

/** Whether the player has to go through this again. Later waits are short. */
export const describeBadge = ({
  phase,
  isFirst,
  isAgain,
}: GameChecksState): { label: string; note?: string } | undefined => {
  // Nobody can promise that the checks never improve again.
  if (isAgain) return { label: "Just this once" };
  return isFirst || phase === "collecting"
    ? {
        label: "First time only",
        note: "You won’t have to wait like this again.",
      }
    : undefined;
};

/** Home's name in the browser's tab, to see from another one how far it is. */
export const describeTab = (state: GameChecksState): string => {
  const minutes = getMinutesLeft(state);
  if (state.phase === "checking" && minutes !== undefined) {
    return `${Math.max(1, minutes)} min left`;
  }
  return "Getting ready";
};
