import type { GameRecord } from "@/core";

/** How far back the app looks. Longer means more games, and a longer wait. */
export type Period = "month" | "3-months" | "6-months" | "year" | "all";

/** The shortest first. */
export const PERIODS: {
  value: Period;
  label: string;
  /** Follows "your 41 rapid games": "from the last month". */
  words: string;
  days?: number;
}[] = [
  { value: "month", label: "Last month", words: "last month", days: 30 },
  {
    value: "3-months",
    label: "Last 3 months",
    words: "last 3 months",
    days: 91,
  },
  {
    value: "6-months",
    label: "Last 6 months",
    words: "last 6 months",
    days: 182,
  },
  { value: "year", label: "Last year", words: "last year", days: 365 },
  { value: "all", label: "All my games", words: "" },
];

/** What everyone had before there was a choice. */
export const NO_CHOICE: Period = "all";

export const isPeriod = (value: unknown): value is Period =>
  PERIODS.some((period) => period.value === value);

export const getPeriod = (value: Period) =>
  PERIODS.find((period) => period.value === value) ?? PERIODS[0];

/**
 * When it starts (ISO 8601), or "" for all games. At midnight, so that it is
 * the same for everything that asks on one day.
 */
export const getPeriodStart = (
  period: Period,
  now: Date = new Date()
): string => {
  const { days } = getPeriod(period);
  if (days === undefined) return "";
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days
  ).toISOString();
};

export const isWithin = (start: string) => (game: GameRecord) =>
  game.endedAt >= start;
