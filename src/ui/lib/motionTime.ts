export type MotionName = "fast" | "mark" | "piece" | "panel" | "count";

/** A time from the design values, in milliseconds. 0 with reduced motion on. */
export function motionTime(name: MotionName): number {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(`--motion-${name}`)
    .trim();
  // Shipped styles are shortened: "240ms" becomes ".24s".
  const time = parseFloat(value) || 0;
  return value.endsWith("ms") ? time : time * 1000;
}

export function standardEase(): string {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--ease-standard")
      .trim() || "ease-out"
  );
}
