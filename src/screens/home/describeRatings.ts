import type { GameRecord, TimeClass } from "@/core";
import type { LinkedAccount } from "@/lib/progress";
import { getRatingHistories, type RatingHistory } from "@/lib/stats";
import type { RatingEntry } from "@/ui";
import { describeDate } from "../game-words";
import { isSameAccount, nameAmong, toAccountKey } from "../sites";

/** What the card has room for. */
const MOST_RATINGS = 3;
const ORDER: TimeClass[] = ["rapid", "blitz", "bullet", "classical", "daily"];

interface AccountRating extends RatingHistory {
  id: string;
  label: string;
}

/**
 * Ratings on two sites, or of two accounts, say different things, so each
 * account keeps its own. Those of the same kind are next to each other.
 */
export const describeRatings = (
  accounts: LinkedAccount[],
  games: GameRecord[],
  main: TimeClass,
  now: Date
): { ratings: RatingEntry[]; mainRating: string } => {
  const isOne = accounts.length === 1;
  const histories = accounts
    .flatMap((account): AccountRating[] =>
      getRatingHistories(
        isOne ? games : games.filter((g) => isSameAccount(g.account, account)),
        account.profile?.ratings
      ).map((history) => {
        const { timeClass } = history;
        const name = capitalise(timeClass);
        return {
          ...history,
          id: isOne ? timeClass : `${timeClass}-${toAccountKey(account)}`,
          label: isOne ? name : `${name} · ${nameAmong(account, accounts)}`,
        };
      })
    )
    .sort((a, b) => ORDER.indexOf(a.timeClass) - ORDER.indexOf(b.timeClass));

  // Those with games first, then back in their usual order.
  const shown = [...histories]
    .sort((a, b) => getRank(b, main) - getRank(a, main))
    .slice(0, MOST_RATINGS);
  return {
    ratings: histories
      .filter((history) => shown.includes(history))
      .map((history) => describeRating(history, now)),
    mainRating: shown[0]?.timeClass === main ? shown[0].id : main,
  };
};

const describeRating = (
  { id, label, timeClass, current, points, lastPlayedAt }: AccountRating,
  now: Date
): RatingEntry => ({
  id,
  label,
  rating: current,
  points: points.map(({ rating }) => rating),
  ...(points.length
    ? {
        from: describeDate(points[0].endedAt, now),
        games: `${points.length} ${points.length === 1 ? "game" : "games"}`,
        to: describeDate(points[points.length - 1].endedAt, now),
      }
    : {
        empty: {
          title: lastPlayedAt
            ? `No ${timeClass} games since ${describeMonth(lastPlayedAt)}`
            : `No recent ${timeClass} games`,
          body: "Your graph starts again with your next one.",
        },
      }),
});

/** The main kind, then what has games. */
const getRank = ({ timeClass, points }: RatingHistory, main: TimeClass) =>
  (timeClass === main ? 2 : 0) + Number(points.length > 0);

const describeMonth = (isoDate: string): string =>
  new Date(isoDate).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

export const capitalise = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);
