import type { GameOutcome } from "@/core";
import type { MyGamesFilters, TimeClassTab } from "@/lib/stats";

/** Leave `month` out for every month. */
export type Filters = MyGamesFilters;

const TABS: TimeClassTab[] = ["all", "blitz", "bullet", "rapid"];
const OUTCOMES: GameOutcome[] = ["win", "draw", "loss"];

type Query = Record<string, string | string[] | undefined>;

/** The filters are kept in the address, so going back brings them back. */
export const readFilters = (query: Query): Filters => {
  const text = (name: string) => {
    const value = query[name];
    return typeof value === "string" && value ? value : undefined;
  };
  const month = text("month");
  return {
    tab: TABS.find((tab) => tab === text("time")) ?? "all",
    outcome: OUTCOMES.find((outcome) => outcome === text("result")),
    month: month && /^\d{4}-\d{2}$/.test(month) ? month : undefined,
    search: text("search"),
  };
};

export const toQuery = ({
  tab,
  outcome,
  month,
  search,
}: Filters): Record<string, string> => ({
  ...(tab !== "all" && { time: tab }),
  ...(outcome && { result: outcome }),
  ...(month && { month }),
  ...(search && { search }),
});
