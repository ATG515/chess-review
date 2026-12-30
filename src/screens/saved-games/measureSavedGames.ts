import { progress } from "@/lib/progress";
import { measureGames } from "@/lib/stats";
import { rememberMeasures } from "./rememberMeasures";

// From next.config.ts, which gets them from scripts/measures-version.ts.
const version = process.env.MEASURES_VERSION;
const shape = process.env.MEASURES_SHAPE;

/**
 * `measureGames`, with the results kept in this browser. After an update of the
 * app they can be the old ones at first: `watchMeasures` says when they changed.
 */
export const { measure: measureSavedGames, watch: watchMeasures } =
  rememberMeasures(measureGames, progress, () =>
    // While developing, the way of measuring changes without a new build.
    process.env.NODE_ENV === "production" && version && shape
      ? { version, shape }
      : undefined
  );
