/** Places closer than this count as the same one. */
const NEAR = 2;

/**
 * Which of the `stops` a turn of the wheel should end at, or undefined when
 * the page may scroll as it likes. Between the first and the last stop every
 * turn goes to the next one. From outside, the page is caught at the first
 * stop it would reach.
 */
export function wheelStop(stops: number[], from: number, delta: number) {
  const first = stops[0];
  const last = stops[stops.length - 1];
  // Ending just short of a stop is as good as reaching it.
  const reach = (last - first) * 0.06;
  if (delta > 0) {
    const next = stops.findIndex((stop) => stop > from + NEAR);
    if (next < 0) return undefined;
    const isCaught = from >= first - NEAR || from + delta + reach >= first;
    return isCaught ? next : undefined;
  }
  const next = stops.filter((stop) => stop < from - NEAR).length - 1;
  if (next < 0) return undefined;
  const isCaught = from <= last + NEAR || from + delta - reach <= last;
  return isCaught ? next : undefined;
}

/** The stop closest to where the page is. */
export const nearestStop = (stops: number[], at: number) =>
  stops.reduce(
    (best, stop, index) =>
      Math.abs(stop - at) < Math.abs(stops[best] - at) ? index : best,
    0
  );

const PAUSE = 120;
const NOTCH = 50;

/**
 * Tells a new push of the wheel or trackpad from the end of the last one. A
 * trackpad goes on sending smaller and smaller steps after the fingers leave.
 */
export function followPushes() {
  let lastDelta = 0;
  let lastAt = -Infinity;
  return (delta: number, at: number) => {
    const size = Math.abs(delta);
    const lastSize = Math.abs(lastDelta);
    const isNew =
      at - lastAt > PAUSE ||
      delta * lastDelta < 0 ||
      size > lastSize * 1.5 + 6 ||
      // A mouse wheel that keeps turning sends equal, large steps.
      (size >= NOTCH && size >= lastSize);
    lastDelta = delta;
    lastAt = at;
    return isNew;
  };
}
