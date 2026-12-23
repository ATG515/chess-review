import type { CheckedGame } from "./home";

export type ConditionId = "colour" | "time-of-day" | "sitting" | "last-result";

/** Two groups of games to compare. A game may be in neither. */
export interface Condition {
  id: ConditionId;
  /** White, before 9 pm, the first two games, after a win. */
  first: { won: number; games: number };
  /** Black, after 9 pm, later games, after a loss. */
  second: { won: number; games: number };
}

/** Fewer games than this on one side say too little. */
const ENOUGH_GAMES = 5;
const CLEAR_GAP = 0.2;
const CLEAR_GAMES = 8;

const NIGHT_FROM = 21;
const NIGHT_TO = 5;
const FIRST_GAMES = 2;
const BREAK = 60 * 60 * 1000;

/**
 * `checked` is one time class, oldest first. The hours are the ones on the
 * player's own clock. Leaves out what there are too few games for.
 */
export const getConditions = (checked: CheckedGame[]): Condition[] => {
  const places = getPlaces(checked);
  const compare = (
    id: ConditionId,
    isFirst: (item: CheckedGame, index: number) => boolean | undefined
  ): Condition => {
    const count = (wanted: boolean) => {
      const group = checked.filter((item, i) => isFirst(item, i) === wanted);
      return {
        won: group.filter(({ outcome }) => outcome === "win").length,
        games: group.length,
      };
    };
    return { id, first: count(true), second: count(false) };
  };

  return [
    compare("colour", ({ game }) => game.userSide === "white"),
    compare("time-of-day", ({ game }) => {
      const hour = new Date(game.endedAt).getHours();
      return hour < NIGHT_FROM && hour >= NIGHT_TO;
    }),
    compare("sitting", (_, index) => places[index] < FIRST_GAMES),
    compare("last-result", (_, index) => {
      if (!places[index]) return undefined;
      const { outcome } = checked[index - 1];
      return outcome === "draw" ? undefined : outcome === "win";
    }),
  ].filter(
    ({ first, second }) =>
      first.games >= ENOUGH_GAMES && second.games >= ENOUGH_GAMES
  );
};

/** Whether the gap is wide enough, over enough games, to put into words. */
export const isClearDifference = ({ first, second }: Condition): boolean =>
  first.games >= CLEAR_GAMES &&
  second.games >= CLEAR_GAMES &&
  Math.abs(first.won / first.games - second.won / second.games) >= CLEAR_GAP;

/** 0 for the first game after a break of an hour, 1 for the next one. */
const getPlaces = (checked: CheckedGame[]): number[] => {
  const places: number[] = [];
  checked.forEach(({ game }, index) => {
    const previous = checked[index - 1]?.game;
    const isNew =
      !previous ||
      Date.parse(game.endedAt) - Date.parse(previous.endedAt) > BREAK;
    places.push(isNew ? 0 : places[index - 1] + 1);
  });
  return places;
};
