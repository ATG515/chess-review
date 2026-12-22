/** Joins class names, leaving out the ones that don't apply. */
export const cx = (...classes: (string | false | undefined)[]) =>
  classes.filter(Boolean).join(" ");
