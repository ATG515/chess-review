import {
  memo,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MoveQuality, Side } from "@/core";
import { ClassificationBadge } from "../classification-badge/ClassificationBadge";
import { cx } from "../lib/cx";
import { playMoveSound, soundBetween } from "../lib/moveSound";
import { Piece, type PieceRole } from "../piece/Piece";
import { type ArrowKind, BoardArrows } from "./BoardArrows";
import { BoardSquares } from "./BoardSquares";
import {
  type BoardPiece,
  fromXY,
  nextPieces,
  type Square,
  toXY,
} from "./position";
import { PromotionPicker } from "./PromotionPicker";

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
   * `lastMove` it also makes the sound of a move.
   */
  fen: string;
  /** The side at the bottom. */
  orientation?: Side;
  /** Read aloud: "Board after 19. Qg3, White at the bottom". */
  label: string;
  lastMove?: { from: Square; to: Square };
  /** The mark on the last move's square. */
  quality?: MoveQuality;
  arrows?: { from: Square; to: Square; kind: ArrowKind }[];
  /** Squares to point out: red for a piece in danger, lime for a hint. */
  rings?: { square: Square; kind: "danger" | "hint" }[];
  /** The king that is in check. */
  check?: Square;
  showCoordinates?: boolean;
  /** Where each piece may go. Leave it out for a board that is only for looking at. */
  legalMoves?: ReadonlyMap<Square, readonly Square[]>;
  onMove?: (move: BoardMove) => void;
  /** While the player picks what a pawn becomes. */
  onPromoting?: (open: boolean) => void;
}

interface Pieces {
  fen: string;
  pieces: BoardPiece[];
  taken: BoardPiece[];
}

let lastId = 0;
const newId = () => ++lastId;

const place = (square: Square, orientation: Side) => {
  const [x, y] = toXY(square, orientation);
  return `translate(${x * 100}%, ${y * 100}%)`;
};

/**
 * Pieces are moved by the browser's own transitions, not by a script on each
 * frame. The graphics chip runs those, so they stay smooth while the page is
 * busy, and a new move starts from wherever the piece is at that moment.
 */
export function Board({
  fen,
  orientation = "white",
  label,
  lastMove,
  quality,
  arrows = [],
  rings = [],
  check,
  showCoordinates = true,
  legalMoves,
  onMove,
  onPromoting,
}: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<Pieces>(() => ({
    fen,
    ...nextPieces([], fen, newId),
  }));
  const [selected, setSelected] = useState<Square>();
  const [promoting, setPromoting] = useState<{ from: Square; to: Square }>();

  if (state.fen !== fen) {
    setState({ fen, ...nextPieces(state.pieces, fen, newId) });
    setSelected(undefined);
    setPromoting(undefined);
  }

  const heard = useRef(fen);
  const isMove = Boolean(lastMove);
  useEffect(() => {
    if (heard.current === fen) return;
    if (isMove) playMoveSound(soundBetween(heard.current, fen));
    heard.current = fen;
  }, [fen, isMove]);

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

  const tryMove = (from: Square, to: Square): boolean => {
    if (!legalMoves?.get(from)?.includes(to)) return false;
    const piece = state.pieces.find((p) => p.square === from);
    setSelected(undefined);
    if (piece?.type === "pawn" && /[18]$/.test(to)) {
      setPromoting({ from, to });
    } else {
      onMove?.({ from, to });
    }
    return true;
  };

  /** A press on a square, by finger, mouse, keyboard or screen reader. */
  const press = (square: Square) => {
    if (selected && tryMove(selected, square)) return;
    setSelected(
      square !== selected && legalMoves?.get(square)?.length
        ? square
        : undefined
    );
  };

  const drag = useDrag({
    root,
    orientation,
    canDrag: (square) => Boolean(legalMoves?.get(square)?.length),
    onPickUp: setSelected,
    onDrop: (from, to) => {
      if (!tryMove(from, to)) setSelected(undefined);
    },
  });

  return (
    <div
      ref={root}
      role={interactive ? undefined : "img"}
      aria-label={interactive ? undefined : label}
      onPointerDown={interactive ? drag.onPointerDown : undefined}
      className={cx(
        "board-squares relative aspect-square w-full rounded-sm select-none",
        interactive && "touch-none"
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
      {check && (
        <Highlight
          key={`check-${check}`}
          square={check}
          orientation={orientation}
          className="rounded-round bg-board-highlight-check"
        />
      )}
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

      {state.taken.map((piece) => (
        <PieceOnBoard
          key={piece.id}
          color={piece.color}
          type={piece.type}
          transform={place(piece.square, orientation)}
          taken
        />
      ))}
      {state.pieces.map((piece) => (
        <PieceOnBoard
          key={piece.id}
          square={piece.square}
          color={piece.color}
          type={piece.type}
          transform={place(piece.square, orientation)}
        />
      ))}

      {targets.map((square) => (
        <span
          key={square}
          aria-hidden
          className={cx(
            "pointer-events-none absolute top-0 left-0 size-1/8",
            state.pieces.some((piece) => piece.square === square)
              ? "hint-capture"
              : "hint-move"
          )}
          style={{ transform: place(square, orientation) }}
        />
      ))}
      <BoardArrows arrows={arrows} orientation={orientation} />
      {quality && lastMove && (
        <span
          key={`${fen}-${quality}`}
          className="pointer-events-none absolute top-0 left-0 size-1/8"
          style={{ transform: place(lastMove.to, orientation) }}
        >
          <span className="absolute top-0 right-0 translate-x-1/3 -translate-y-1/3">
            <span className="block land">
              <ClassificationBadge quality={quality} size="medium" />
            </span>
          </span>
        </span>
      )}

      {interactive && (
        <BoardSquares
          label={label}
          orientation={orientation}
          pieces={state.pieces}
          selected={selected}
          targets={targets}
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
}: {
  square?: Square;
  color: Side;
  type: PieceRole;
  transform: string;
  taken?: boolean;
}) {
  return (
    <div
      aria-hidden
      data-piece={square}
      className={cx("board-piece", taken && "board-piece-taken")}
      style={{ transform }}
    >
      <Piece color={color} type={type} />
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

/**
 * Dragging moves the piece's element directly, without drawing the board again
 * for each pixel. Letting go puts its own place back, and the transition takes
 * it there from wherever the finger left it.
 */
function useDrag({
  root,
  orientation,
  canDrag,
  onPickUp,
  onDrop,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  orientation: Side;
  canDrag: (square: Square) => boolean;
  onPickUp: (square: Square) => void;
  onDrop: (from: Square, to: Square) => void;
}) {
  const latest = useRef({ canDrag, onPickUp, onDrop });
  const stop = useRef<() => void>(undefined);
  useEffect(() => {
    latest.current = { canDrag, onPickUp, onDrop };
  });
  useEffect(() => () => stop.current?.(), []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent) => {
      const board = root.current;
      if (!board || event.button !== 0 || !event.isPrimary) return;
      const box = board.getBoundingClientRect();
      const size = box.width / 8;
      const squareAt = (x: number, y: number) =>
        fromXY(
          Math.floor((x - box.left) / size),
          Math.floor((y - box.top) / size),
          orientation
        );
      const from = squareAt(event.clientX, event.clientY);
      if (!from) return;
      const piece = board.querySelector<HTMLElement>(`[data-piece="${from}"]`);
      const draggable = piece && latest.current.canDrag(from);
      const start = { x: event.clientX, y: event.clientY };
      const resting = piece?.style.transform ?? "";
      let dragging = false;

      const move = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId || !draggable) return;
        if (!dragging) {
          if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return;
          dragging = true;
          piece.dataset.dragging = "";
          latest.current.onPickUp(from);
        }
        piece.style.transform = `translate(${e.clientX - box.left - size / 2}px, ${
          e.clientY - box.top - size / 2
        }px) scale(1.1)`;
      };
      const finish = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        if (piece && dragging) {
          delete piece.dataset.dragging;
          piece.style.transform = resting;
        }
        stop.current = undefined;
      };
      const up = (e: PointerEvent) => {
        if (e.pointerId !== event.pointerId) return;
        const to = squareAt(e.clientX, e.clientY);
        const wasDragging = dragging;
        finish();
        if (wasDragging && to && to !== from) latest.current.onDrop(from, to);
      };
      const cancel = () => finish();
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      stop.current = finish;
    },
    [orientation, root]
  );

  return { onPointerDown };
}
