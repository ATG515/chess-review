/** Made once, because making it takes longer than using it. */
const SHORT_MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });

/** "today", "yesterday", "19 Dec", or "19 Dec 2025" in another year. */
export const describeDay = (isoDate: string, now: Date): string => {
  const date = new Date(isoDate);
  const daysAgo = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  if (date >= daysAgo(0) && date < daysAgo(-1)) return "today";
  if (date >= daysAgo(1) && date < daysAgo(0)) return "yesterday";
  return describeDate(isoDate, now);
};

/** "19 Dec", or "19 Dec 2025" in another year. */
export const describeDate = (isoDate: string, now: Date): string => {
  const date = new Date(isoDate);
  const month = SHORT_MONTH.format(date);
  // Some browsers write "Sept".
  const day = `${date.getDate()} ${month.slice(0, 3)}`;
  return date.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${date.getFullYear()}`;
};

/** "9:39 pm", on the device's clock. */
export const describeTime = (isoDate: string): string => {
  const date = new Date(isoDate);
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${date.getHours() % 12 || 12}:${minutes} ${date.getHours() < 12 ? "am" : "pm"}`;
};

/** "Practise these 10", or "Practise 10 of them" when there are more. */
export const describePractise = (picked: number, of = picked): string => {
  if (picked === 1) return "Practise this move";
  if (picked < of) return `Practise ${picked} of them`;
  return picked === 2 ? "Practise both" : `Practise these ${picked}`;
};
