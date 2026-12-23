import type { CSSProperties, ReactNode } from "react";
import type { MoveQuality, Side } from "@/core";
import { type Square, toXY } from "./position";

/** The moves that get more than a mark. */
export type BigMoment = "brilliant" | "great" | "blunder";

export const bigMomentOf = (
  quality: MoveQuality | undefined
): BigMoment | undefined =>
  quality === "brilliant" || quality === "great" || quality === "blunder"
    ? quality
    : undefined;

const COLOR: Record<BigMoment, string> = {
  brilliant: "text-move-brilliant-solid",
  great: "text-move-great-solid",
  blunder: "text-move-blunder-solid",
};

/** Every third bit is pale, so that the spray shows on any board. */
const PALE: Record<BigMoment, string> = {
  brilliant: "text-move-brilliant-tint",
  great: "text-move-great-tint",
  blunder: "text-move-blunder-tint",
};

interface Bit {
  /** Degrees, clockwise from straight up. */
  turn: number;
  /** How far it flies, in squares. */
  reach: number;
  size: number;
  pale: boolean;
}

/** Near and far bits take turns, so that it looks like a spray and not a ring. */
const spray = (count: number, near: number, far: number, size: number) =>
  Array.from({ length: count }, (_, i): Bit => {
    const isFar = i % 2 === 0;
    return {
      turn: (360 / count) * i + (isFar ? 8 : -5),
      reach: isFar ? far : near,
      size: isFar ? size : size * 0.7,
      pale: i % 3 === 1,
    };
  });

const BITS: Record<BigMoment, { shape: string; bits: Bit[] }> = {
  brilliant: { shape: "burst-star", bits: spray(14, 1.4, 2.2, 0.5) },
  great: { shape: "burst-streak", bits: spray(10, 1.05, 1.5, 0.5) },
  blunder: { shape: "burst-shard", bits: spray(9, 1, 1.6, 0.3) },
};

/** Cracks from the middle of the square, on a drawing of 100 by 100. */
const CRACKS =
  "M50 50 58 37 55 27 64 12M58 37 69 33M50 50 65 53 74 48 91 55M74 48 80 37M50 50 57 64 54 73 63 90M57 64 69 70M50 50 39 62 28 63 17 78M39 62 40 76M50 50 36 45 27 49 8 41M36 45 29 33M50 50 45 36 36 26 37 14";

export interface MoveBurstProps {
  moment: BigMoment;
  from: Square;
  to: Square;
  orientation: Side;
}

/** The part on the squares, which never covers a piece. */
export function BurstUnderPieces({
  moment,
  from,
  to,
  orientation,
}: MoveBurstProps) {
  return (
    <Layer moment={moment}>
      {moment === "great" && (
        <Trail from={from} to={to} orientation={orientation} />
      )}
      <span className="burst-square" style={at(to, orientation)}>
        <span className="absolute inset-0 burst-flash" />
        {moment === "brilliant" && <span className="burst-rays" />}
        {moment === "blunder" && (
          <svg viewBox="0 0 100 100" className="burst-cracks">
            <path d={CRACKS} />
          </svg>
        )}
      </span>
    </Layer>
  );
}

/** Thin rings and small bits that fly over the pieces and are gone. */
export function BurstOverPieces({ moment, to, orientation }: MoveBurstProps) {
  const { shape, bits } = BITS[moment];
  return (
    <Layer moment={moment}>
      <span className="burst-square" style={at(to, orientation)}>
        <span className="burst-ring" />
        {moment === "brilliant" && <span className="burst-ring burst-late" />}
        {bits.map(({ turn, reach, size, pale }) => (
          <span
            key={turn}
            className="burst-bit"
            style={
              {
                "--turn": `${turn}deg`,
                "--reach": `${reach * -100}%`,
                "--size": size,
              } as CSSProperties
            }
          >
            <span className={pale ? `${shape} ${PALE[moment]}` : shape} />
          </span>
        ))}
      </span>
    </Layer>
  );
}

function Layer({
  moment,
  children,
}: {
  moment: BigMoment;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      data-burst={moment}
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-sm burst ${COLOR[moment]}`}
    >
      {children}
    </span>
  );
}

/** A streak of light along the way the piece came. */
function Trail({ from, to, orientation }: Omit<MoveBurstProps, "moment">) {
  const [x1, y1] = toXY(from, orientation);
  const [x2, y2] = toXY(to, orientation);
  const [x, y] = [x2 - x1, y2 - y1];
  return (
    <span
      className="absolute h-1/8 origin-left"
      style={{
        left: `${(x1 + 0.5) * 12.5}%`,
        top: `${y1 * 12.5}%`,
        width: `${Math.hypot(x, y) * 12.5}%`,
        transform: `rotate(${Math.atan2(y, x)}rad)`,
      }}
    >
      <span className="burst-trail" />
    </span>
  );
}

const at = (square: Square, orientation: Side) => {
  const [x, y] = toXY(square, orientation);
  return { transform: `translate(${x * 100}%, ${y * 100}%)` };
};
