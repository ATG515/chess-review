/**
 * "about 20 minutes". Rounded up, because finishing early is the nicer
 * surprise, and more so the longer it takes, so that it doesn't change every
 * minute.
 */
export const nameWait = (minutes: number): string => {
  if (minutes <= 1) return "less than a minute";
  if (minutes <= 10) return `about ${minutes} minutes`;
  const rounded = Math.ceil(minutes / 5) * 5;
  if (rounded < 60) return `about ${rounded} minutes`;
  const hours = Math.ceil(minutes / 30) / 2;
  if (hours === 1) return "about an hour";
  if (hours === 1.5) return "about an hour and a half";
  return `about ${hours} hours`;
};
