import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { rememberMeasures } from "./rememberMeasures";

/** `measureGames`, with the results kept in this browser. */
export const measureSavedGames = rememberMeasures(measureGames, progress, () =>
  // The way of measuring may change with any new version of the app.
  typeof window === "undefined" || process.env.NODE_ENV !== "production"
    ? undefined
    : (window as { __NEXT_DATA__?: { buildId?: string } }).__NEXT_DATA__
        ?.buildId
);
