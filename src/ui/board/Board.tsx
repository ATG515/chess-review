import {
  memo,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MoveQuality, Side } from "@/core";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";
import { playMoveSound, soundBetween } from "../lib/moveSound";
import { Piece, type PieceProps, type PieceRole } from "../piece/Piece";
import { attackedKing } from "./attackedKing";
import { type ArrowKind, BoardArrows } from "./BoardArrows";
import { BoardSquares } from "./BoardSquares";
import {
  type BigMoment,
  bigMomentOf,
  BurstOverPieces,
  BurstUnderPieces,
} from "./MoveBurst";
import {
  type BoardPiece,
  fromXY,
  nextPieces,
  type Square,
  toXY,
} from "./position";
import { PromotionPicker } from "./PromotionPicker";
import { type MarkColor, useMarks } from "./useMarks";
import { useDrag } from "./useDrag";

export type { Square } from "./position";

export type PromotionPiece = "queen" | "rook" | "bishop" | "knight";

export interface BoardMove {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
}

export interface BoardProps {
  /**
   * The position. When it changes, the pieces slide to their new squares. With a
   * `lastMove` it also makes the sound of a move. A king in check or checkmate
   * is found from it.
   */
  fen: string;
  /**
   * Which game this is, on a board that stays for the next one. A new game
   * starts without the arrows and marks a player drew.
   */
  game?: string;
  /** The side at the bottom. */
  orientation?: Side;
  /** Read aloud: "Board after 19. Qg3, White at the bottom". */
  label: string;
  lastMove?: { from: Square; to: Square };
  /**
   * The mark on the last move's square. A brilliant move, a great move and a
   * blunder also get a burst, about a second long.
   */
  quality?: MoveQuality;
  arrows?: { from: Square; to: Square; kind: ArrowKind }[];
  /**
   * A better move that wasn't played: an arrow, the best move's mark, and a
   * faint piece where it would stand. Leave `piece` out if the square is taken.
   */
  missed?: { from: Square; to: Square; piece?: PieceProps };
  /** Squares to point out: red for a piece in danger, lime for a hint. */
  rings?: { square: Square; kind: "danger" | "hint" }[];
  showCoordinates?: boolean;
  /** Where each piece may go. Leave it out for a board that is only for looking at. */
  legalMoves?: ReadonlyMap<Square, readonly Square[]>;
  onMove?: (move: BoardMove) => void;
  /**
   * Whose pieces can be picked up. It is the side to move, unless a player
   * lines up a move during the opponent's turn.
   */
  movable?: Side;
  /** A move that is lined up. Its piece already stands on the new square. */
  premove?: { from: Square; to: Square };
  /** A press beside the pieces, which calls it off. */
  onCancelPremove?: () => void;
  /** For small boards that show a line in passing. */
  silent?: boolean;
  /** While the player picks what a pawn becomes. */
  onPromoting?: (open: boolean) => void;
}

interface Pieces {
  fen: string;
  /** The player could only line up a move, not make one. */
  ahead: boolean;
  pieces: BoardPiece[];
  taken: BoardPiece[];
  /** Counts the positions, to start the jolt of a second blunder in a row. */
  turn: number;
}

let lastId = 0;
const newId = () => ++lastId;

const place = (square: Square, orientation: Side) => {
  const [x, y] = toXY(square, orientation);
  return `translate(${x * 100}%, ${y * 100}%)`;
};

const sideToMove = (fen: string): Side =>
  fen.split(" ")[1] === "b" ? "black" : "white";

const MARK: Record<MarkColor, string> = {
  amber: "bg-board-mark-amber",
  green: "bg-board-mark-green",
  coral: "bg-board-mark-coral",
  blue: "bg-board-mark-blue",
};

const MARK_ARRIVES: Record<BigMoment, string> = {
  brilliant: "land-spinning",
  great: "land-bouncing",
  blunder: "land-hard",
};
const PIECE_REACTS: Record<BigMoment, string> = {
  brilliant: "piece-leaps",
  great: "piece-hops",
  blunder: "piece-shakes",
};

/** Dropping the king on its own rook castles too. */
const castleTo = (from: Square, to: Square) =>
  `${to[0] > from[0] ? "g" : "c"}${from[1]}` as Square;

/**
 * Pieces are moved by the browser's own transitions, not by a script on each
 * frame. The graphics chip runs those, so they stay smooth while the page is
 * busy, and a new move starts from wherever the piece is at that moment.
 */
export function Board({
  fen,
  game,
  orientation = "white",
  label,
  lastMove,
  quality,
  arrows = [],
  rings = [],
  missed,
  showCoordinates = true,
  legalMoves,
  onMove,
  movable = sideToMove(fen),
  premove,
  onCancelPremove,
  silent = false,
  onPromoting,
}: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const dropSquare = useRef<HTMLSpanElement>(null);
  const ahead = movable !== sideToMove(fen);
  const [state, setState] = useState<Pieces>(() => ({
    fen,
    ahead,
    ...nextPieces([], fen, newId),
    turn: 0,
  }));
  const [selected, setSelected] = useState<Square>();
  const [promoting, setPromoting] = useState<{ from: Square; to: Square }>();

  if (state.fen !== fen) {
    const next = nextPieces(state.pieces, fen, newId);
    setState({ fen, ahead, ...next, turn: state.turn + 1 });
    setPromoting(undefined);
    // A piece picked up during the opponent's turn stays in the hand.
    const held = next.pieces.find(({ square }) => square === selected);
    if (!state.ahead || held?.color !== movable) setSelected(undefined);
  }

  // The game can end on time while a piece is in the hand.
  if (!legalMoves && (selected || promoting)) {
    setSelected(undefined);
    setPromoting(undefined);
  }

  const moment = lastMove && bigMomentOf(quality);
  const attacked = attackedKing(fen);
  const attack = attacked?.by;
  const heard = useRef(fen);
  const isHeard = Boolean(lastMove) && !silent;
  useEffect(() => {
    if (heard.current === fen) return;
    if (isHeard) playMoveSound(soundBetween(heard.current, fen), attack);
    heard.current = fen;
  }, [fen, isHeard, attack]);

  const isPromoting = Boolean(promoting);
  const announcePromoting = useRef(onPromoting);
  useEffect(() => {
    announcePromoting.current = onPromoting;
  });
  useEffect(() => {
    if (!isPromoting) return;
    announcePromoting.current?.(true);
    return () => announcePromoting.current?.(false);
  }, [isPromoting]);

  const targets = selected ? (legalMoves?.get(selected) ?? []) : [];
  const interactive = Boolean(legalMoves);

  const pieceOn = (square: Square) =>
    state.pieces.find((piece) => piece.square === square);
  const canPickUp = (square: Square) =>
    interactive && pieceOn(square)?.color === movable;

  const tryMove = (from: Square, to: Square): boolean => {
    if (!legalMoves?.get(from)?.includes(to)) return false;
    setSelected(undefined);
    if (pieceOn(from)?.type !== "pawn" || !/[18]$/.test(to)) {
      onMove?.({ from, to });
    } else if (ahead) {
      onMove?.({ from, to, promotion: "queen" });
    } else {
      setPromoting({ from, to });
    }
    return true;
  };

  /** A press on a square by keyboard or screen reader. */
  const press = (square: Square) => {
    if (selected && tryMove(selected, square)) return;
    setSelected(square !== selected && canPickUp(square) ? square : undefined);
  };

  const squareAt = (x: number, y: number) => {
    const box = root.current?.getBoundingClientRect();
    if (!box) return undefined;
    const size = box.width / 8;
    return fromXY(
      Math.floor((x - box.left) / size),
      Math.floor((y - box.top) / size),
      orientation
    );
  };

  const wasSelected = useRef(false);
  const startDrag = useDrag({
    root,
    dropSquare,
    orientation,
    squareAt,
    onDrop: (from, to) => {
      if (tryMove(from, to)) return;
      if (pieceOn(from)?.type === "king" && pieceOn(to)?.color === movable) {
        tryMove(from, castleTo(from, to));
      }
    },
    onClick: (square) => {
      if (selected && selected !== square && tryMove(selected, square)) return;
      if (wasSelected.current || !canPickUp(square)) setSelected(undefined);
    },
  });
  const {
    marks,
    start: startMark,
    clear: clearMarks,
  } = useMarks(`${game} ${fen}`, squareAt);

  const onPointerDown = (event: ReactPointerEvent) => {
    if (!event.isPrimary) return;
    if (event.button === 2 || (event.button === 0 && event.ctrlKey)) {
      setSelected(undefined);
      onCancelPremove?.();
      startMark(event);
      return;
    }
    if (event.button !== 0) return;
    clearMarks();
    if (!interactive) return;
    const square = squareAt(event.clientX, event.clientY);
    if (!square) return;

    const isTarget = targets.includes(square);
    const pickUp = !isTarget && canPickUp(square);
    wasSelected.current = selected === square;
    // Selected on the way down, like picking up a real piece.
    if (pickUp) setSelected(square);
    if (!isTarget) onCancelPremove?.();
    startDrag(event, square, pickUp);
  };

  return (
    <div
      ref={root}
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : label}
      onPointerDown={onPointerDown}
      onContextMenu={(event) => event.preventDefault()}
      className={cx(
        "board-squares relative aspect-square w-full rounded-sm select-none",
        interactive && "touch-none",
        moment === "blunder" && (state.turn % 2 ? "jolt" : "jolt-again")
      )}
    >
      {lastMove && (
        <>
          <Highlight
            key={`from-${lastMove.from}`}
            square={lastMove.from}
            orientation={orientation}
            className="bg-board-highlight-last-move"
          />
          <Highlight
            key={`to-${lastMove.to}`}
            square={lastMove.to}
            orientation={orientation}
            className="bg-board-highlight-last-move"
          />
        </>
      )}
      {attacked && (
        <Highlight
          key={`${attacked.by}-${attacked.square}`}
          square={attacked.square}
          orientation={orientation}
          className={
            attacked.by === "checkmate"
              ? "bg-board-highlight-checkmate"
              : "glow-check"
          }
        />
      )}
      {premove &&
        [premove.from, premove.to].map((square) => (
          <Highlight
            key={`premove-${square}`}
            square={square}
            orientation={orientation}
            className="bg-board-highlight-premove"
          />
        ))}
      {marks
        .filter(({ from, to }) => from === to)
        .map(({ to, color }) => (
          <Highlight
            key={`mark-${to}`}
            square={to}
            orientation={orientation}
            className={MARK[color]}
          />
        ))}
      {selected && (
        <Highlight
          key={`selected-${selected}`}
          square={selected}
          orientation={orientation}
          className="bg-board-highlight-selected"
        />
      )}
      {rings.map(({ square, kind }) => (
        <Highlight
          key={`ring-${square}`}
          square={square}
          orientation={orientation}
          className={kind === "danger" ? "ring-danger" : "ring-hint"}
        />
      ))}
      {showCoordinates && <Coordinates orientation={orientation} />}
      {moment && lastMove && (
        <BurstUnderPieces
          key={`under-${fen}-${moment}`}
          moment={moment}
          from={lastMove.from}
          to={lastMove.to}
          orientation={orientation}
        />
      )}

      {state.taken.map((piece) => (
        <PieceOnBoard
          key={piece.id}
          color={piece.color}
          type={piece.type}
          transform={place(piece.square, orientation)}
          taken
        />
      ))}
      {state.pieces
        .filter(({ square }) => square !== premove?.to)
        .map((piece) => (
          <PieceOnBoard
            key={piece.id}
            square={piece.square}
            color={piece.color}
            type={piece.type}
            // A piece with a move lined up waits where it is going.
            transform={place(
              premove?.from === piece.square ? premove.to : piece.square,
              orientation
            )}
            moment={piece.square === lastMove?.to ? moment : undefined}
          />
        ))}
      {moment && lastMove && (
        <BurstOverPieces
          key={`over-${fen}-${moment}`}
          moment={moment}
          from={lastMove.from}
          to={lastMove.to}
          orientation={orientation}
        />
      )}

      {targets.map((square) => (
        <span
          key={square}
          aria-hidden
          className={cx(
            "pointer-events-none absolute top-0 left-0 size-1/8",
            pieceOn(square) ? "hint-capture" : "hint-move"
          )}
          style={{ transform: place(square, orientation) }}
        />
      ))}
      <span
        ref={dropSquare}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 size-1/8 ring-drop opacity-0"
      />
      <BoardArrows
        arrows={
          missed
            ? [{ from: missed.from, to: missed.to, kind: "best" }, ...arrows]
            : arrows
        }
        orientation={orientation}
      />
      {missed?.piece && (
        <span
          key={`missed-${fen}`}
          aria-hidden
          data-missed={missed.to}
          className="pointer-events-none absolute top-0 left-0 size-1/8 appear"
          style={{ transform: place(missed.to, orientation) }}
        >
          <span className="block opacity-20">
            <Piece {...missed.piece} />
          </span>
        </span>
      )}
      <BoardArrows
        arrows={marks
          .filter(({ from, to }) => from !== to)
          .map(({ from, to, color }) => ({ from, to, kind: color }))}
        orientation={orientation}
      />
      {missed && missed.to !== lastMove?.to && (
        <CornerMark
          key={`missed-mark-${fen}`}
          square={missed.to}
          orientation={orientation}
        >
          <ClassificationBadge quality="best" size="medium" />
        </CornerMark>
      )}
      {quality && lastMove && (
        <CornerMark
          key={`${fen}-${quality}`}
          square={lastMove.to}
          orientation={orientation}
          arrival={moment && MARK_ARRIVES[moment]}
        >
          <ClassificationBadge quality={quality} size="medium" />
        </CornerMark>
      )}
      {attacked?.by === "checkmate" && (
        <CornerMark
          key={`checkmate-mark-${attacked.square}`}
          square={attacked.square}
          orientation={orientation}
        >
          <CheckmateBadge />
        </CornerMark>
      )}

      {interactive && (
        <BoardSquares
          label={label}
          orientation={orientation}
          pieces={state.pieces}
          selected={selected}
          targets={targets}
          movable={movable}
          attacked={attacked}
          onPress={press}
        />
      )}
      {promoting && (
        <PromotionPicker
          square={promoting.to}
          orientation={orientation}
          onChoose={(promotion) => {
            onMove?.({ ...promoting, promotion });
            setPromoting(undefined);
          }}
          onCancel={() => setPromoting(undefined)}
        />
      )}
    </div>
  );
}

/** Drawn again only when this piece changes, not on every move. */
const PieceOnBoard = memo(function PieceOnBoard({
  square,
  color,
  type,
  transform,
  taken = false,
  moment,
}: {
  square?: Square;
  color: Side;
  type: PieceRole;
  transform: string;
  taken?: boolean;
  moment?: BigMoment;
}) {
  return (
    <div
      aria-hidden
      data-piece={square}
      className={cx("board-piece", taken && "board-piece-taken")}
      style={{ transform }}
    >
      <span className={cx("block size-full", moment && PIECE_REACTS[moment])}>
        <Piece color={color} type={type} />
      </span>
    </div>
  );
});

const Highlight = memo(function Highlight({
  square,
  orientation,
  className,
}: {
  square: Square;
  orientation: Side;
  className: string;
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-0 left-0 size-1/8 appear ${className}`}
      style={{ transform: place(square, orientation) }}
    />
  );
});

/** Sits on the corner of a square and arrives after the piece has landed. */
function CornerMark({
  square,
  orientation,
  arrival = "land",
  children,
}: {
  square: Square;
  orientation: Side;
  arrival?: string;
  children: ReactNode;
}) {
  return (
    <span
      className="pointer-events-none absolute top-0 left-0 size-1/8"
      style={{ transform: place(square, orientation) }}
    >
      <span className="absolute top-0 right-0 translate-x-1/3 -translate-y-1/3">
        <span className={`block ${arrival}`}>{children}</span>
      </span>
    </span>
  );
}

/** The sign for checkmate in written moves. */
const CheckmateBadge = () => (
  <span
    aria-hidden
    data-checkmate
    className="grid size-24 place-items-center rounded-round border border-surface bg-ink text-on-ink"
  >
    <svg viewBox="0 0 16 16" className="size-full">
      <text
        x="8"
        y="11.2"
        textAnchor="middle"
        fill="currentColor"
        className="badge-symbol"
      >
        #
      </text>
    </svg>
  </span>
);

const Coordinates = memo(function Coordinates({
  orientation,
}: {
  orientation: Side;
}) {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const rank = fromXY(0, i, orientation)?.[1];
    const file = fromXY(i, 7, orientation)?.[0];
    const tone = (dark: boolean) =>
      dark ? "text-board-coord-on-dark" : "text-board-coord-on-light";
    return (
      <span
        key={i}
        aria-hidden
        className="pointer-events-none type-mono-notation-s"
      >
        <span
          className={cx(
            "absolute top-0 left-0 size-1/8 p-4",
            tone(i % 2 === 1)
          )}
          style={{ transform: `translateY(${i * 100}%)` }}
        >
          {rank}
        </span>
        <span
          className={cx(
            "absolute bottom-0 left-0 flex size-1/8 items-end justify-end p-4",
            tone(i % 2 === 0)
          )}
          style={{ transform: `translateX(${i * 100}%)` }}
        >
          {file}
        </span>
      </span>
    );
  });
});
