import type { TimeClass } from "@/core";
import { MAIN_TIME_CLASSES } from "@/lib/stats";
import { createSavedChoice } from "../savedChoice";

/**
 * Which games the patterns are about: rapid, blitz, bullet or classical. Null
 * until the player picks one, and then they are about what is played most.
 */
export const {
  read: readTimeClass,
  save: saveTimeClass,
  useChoice: useTimeClass,
} = createSavedChoice(
  "timeClass",
  (saved): TimeClass | null =>
    MAIN_TIME_CLASSES.find((timeClass) => timeClass === saved) ?? null
);
