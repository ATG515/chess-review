/**
 * A soft lime light at the foot of a black page. Put it in a box that hides
 * what sticks out. It is a gradient, not a blur, so it costs nothing to draw.
 */
export function Glow() {
  return (
    <div
      aria-hidden
      style={{
        width: "62.5rem",
        height: "47.5rem",
        background:
          "radial-gradient(closest-side, color-mix(in srgb, var(--c-bg-signal) 32%, transparent), color-mix(in srgb, var(--c-bg-signal) 22%, transparent) 35%, color-mix(in srgb, var(--c-bg-signal) 6%, transparent) 72%, transparent)",
      }}
      className="pointer-events-none absolute bottom-0 left-1/2 hidden -translate-x-1/2 translate-y-1/2 tablet:block"
    />
  );
}
