import { createSavedChoice } from "../savedChoice";
import { isPeriod, NO_CHOICE, type Period } from "./period";

export const {
  read: readPeriod,
  save: savePeriod,
  useChoice: usePeriod,
} = createSavedChoice("period", (saved): Period =>
  isPeriod(saved) ? saved : NO_CHOICE
);
