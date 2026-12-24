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
  const when = {
    today: `at ${describeTime(listedAt)}`,
    yesterday: "yesterday",
  }[day];
  return `${siteName} last updated its list ${when ?? `on ${day}`}. Missing a game? Paste it in My games.`;
};
