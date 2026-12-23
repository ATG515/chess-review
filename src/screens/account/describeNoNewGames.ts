import { describeDay, describeTime } from "../game-words";

const MINUTE = 60 * 1000;

/** A game that ended after the site made its list can still be missing. */
export const describeNoNewGames = (
  siteName: string,
  listedAt: string | undefined,
  now = new Date()
): string => {
  if (!listedAt || now.getTime() - Date.parse(listedAt) < 2 * MINUTE) {
    return "No new games";
  }
  const day = describeDay(listedAt, now);
  const when = day === "today" ? describeTime(listedAt) : day;
  return `No new games. ${siteName}’s list is from ${when}.`;
};
