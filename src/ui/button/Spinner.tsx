/** Turns on the graphics chip, so it keeps moving while the page is busy. */
export function Spinner() {
  return (
    <svg
      aria-hidden
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className="spin"
    >
      <path d="M8 2a6 6 0 1 1-6 6" />
    </svg>
  );
}
