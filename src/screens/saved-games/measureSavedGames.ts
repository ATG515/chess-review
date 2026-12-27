import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { rememberMeasures } from "./rememberMeasures";

/** `measureGames`, with the results kept in this browser. */
export const measureSavedGames = rememberMeasures(measureGames, progress, () =>
  // While developing, the way of measuring changes without a new build.
  process.env.NODE_ENV === "production"
    ? process.env.MEASURES_VERSION
    : undefined
);
