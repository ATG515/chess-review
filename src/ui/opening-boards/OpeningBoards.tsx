import { cx } from "../lib/cx";
import { MiniBoard } from "../mini-board/MiniBoard";

/** Places are shares of the picture, so it scales as one. */
const BOARDS = [
  {
    name: "Modern Defense",
    fen: "rnbqk1nr/ppppppbp/6p1/8/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 1 3",
    style: { left: "7.9%", top: "16.7%", width: "38.6%" },
    lean: "-rotate-8 starting:translate-x-1/2 starting:rotate-0",
  },
  {
    name: "Larsen’s Opening",
    fen: "rnbqkbnr/pppp1ppp/8/4p3/8/1P6/PBPPPPPP/RN1QKBNR b KQkq - 1 2",
    style: { left: "56.4%", top: "17.3%", width: "38.6%" },
    lean: "rotate-8 starting:-translate-x-1/2 starting:rotate-0",
  },
  {
    name: "Caro-Kann Defense",
    fen: "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3",
    style: { left: "28.6%", top: "6.7%", width: "45.7%" },
    lean: "",
  },
];

/** Three openings, spread like cards. Fills the width it is given. */
export function OpeningBoards() {
  return (
    <div
      aria-hidden
      style={{ aspectRatio: "560 / 300" }}
      className="relative w-full max-w-popup"
    >
      {/* A gradient, not a blur, so it costs nothing to draw. */}
      <div
        style={{
          left: "-25%",
          top: "10%",
          width: "150%",
          height: "150%",
          background:
            "radial-gradient(closest-side, color-mix(in srgb, var(--c-bg-signal) 34%, transparent), color-mix(in srgb, var(--c-bg-signal) 18%, transparent) 45%, color-mix(in srgb, var(--c-bg-signal) 5%, transparent) 75%, transparent)",
        }}
        className="pointer-events-none absolute hidden tablet:block"
      />
      {BOARDS.map(({ name, fen, style, lean }) => (
        <div
          key={name}
          style={style}
          className={cx(
            "absolute rounded-lg bg-surface p-4 shadow-elevation-3 transition motion-panel tablet:p-8",
            lean
          )}
        >
          <MiniBoard fen={fen} />
        </div>
      ))}
    </div>
  );
}
