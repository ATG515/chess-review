import type { GameChecksState } from "../game-checks";

const MINUTE = 60_000;

/** In whole minutes, or undefined while nobody can tell. */
const getMinutesLeft = ({ msLeft }: GameChecksState) =>
  msLeft === undefined ? undefined : Math.ceil(msLeft / MINUTE);

/**
 * Rounded up, because finishing early is the nicer surprise, and more so the
 * longer it takes, so that it doesn't change every minute.
 */
const nameWait = (minutes: number): string => {
  if (minutes <= 1) return "less than a minute";
  if (minutes <= 10) return `about ${minutes} minutes`;
  const rounded = Math.ceil(minutes / 5) * 5;
  if (rounded < 60) return `about ${rounded} minutes`;
  const hours = Math.ceil(minutes / 30) / 2;
  if (hours === 1) return "about an hour";
  if (hours === 1.5) return "about an hour and a half";
  return `about ${hours} hours`;
};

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
  return {
    title,
    body: isMobile
      ? "Review a game meanwhile. This pauses when you leave the app."
      : "Review a game meanwhile, or come back later. Keep this tab open.",
  };
};

/** Home's name in the browser's tab, to see from another one how far it is. */
export const describeTab = (state: GameChecksState): string => {
  const minutes = getMinutesLeft(state);
  if (state.phase === "checking" && minutes !== undefined) {
    return `${Math.max(1, minutes)} min left`;
  }
  return "Getting ready";
};
