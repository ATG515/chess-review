import type { Color, Move, Square } from "chess.js";
import {
  attackers,
  attacks,
  canCastle,
  gainFromTaking,
  isOpenFile,
  isPassedPawn,
  kingCover,
  kingSquare,
  material,
  other,
  pieceAt,
  piecesOf,
  valueOf,
} from "../position";
import { capital, NAMES, sideFor } from "../sentences";
import type { PieceOn, Voice } from "../types";

/** What can be read off a board, in words, for the model to reason with. */

/** "White’s queen on f3" */
export const named = ({ type, color, square }: PieceOn, voice: Voice) =>
  `${sideFor(color, voice).own} ${NAMES[type]} on ${square}`;

const list = (parts: string[]): string =>
  parts.length < 2
    ? (parts[0] ?? "")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;

const piecesAt = (fen: string, squares: Square[]) =>
  squares.map((square) => pieceAt(fen, square)!);

/** Who attacks a piece and who protects it. */
export const describeContact = (
  fen: string,
  square: Square,
  voice: Voice
): string | undefined => {
  const piece = pieceAt(fen, square);
  if (!piece || piece.type === "k") return undefined;
  const names = (by: Color) =>
    list(piecesAt(fen, attackers(fen, square, by)).map((p) => named(p, voice)));
  const by = names(other(piece.color));
  const guards = names(piece.color);
  if (!by) return undefined;
  return `${capital(named(piece, voice))} is attacked by ${by}, and ${guards ? `protected by ${guards}` : "nothing protects it"}.`;
};

/** The pieces a side could lose material on if the other side took now. */
export const piecesInDanger = (fen: string, color: Color): PieceOn[] =>
  piecesOf(fen, color)
    .filter(({ type }) => type !== "k")
    .filter(({ square }) => gainFromTaking(fen, square, other(color)))
    .sort((a, b) => valueOf(b.type) - valueOf(a.type));

const HOME: Record<Color, Record<string, Square[]>> = {
  w: { n: ["b1", "g1"], b: ["c1", "f1"] },
  b: { n: ["b8", "g8"], b: ["c8", "f8"] },
};

const describeKing = (fen: string, color: Color, voice: Voice): string => {
  const me = sideFor(color, voice);
  const king = kingSquare(fen, color);
  const file = king[0];
  const home = color === "w" ? "1" : "8";
  const queens = piecesOf(fen, other(color)).some(({ type }) => type === "q");
  if (!queens) return "";
  if (king[1] === home && ["d", "e"].includes(file)) {
    const rights = canCastle(fen, color)
      ? "and can still castle"
      : "and can no longer castle";
    return `${capital(me.own)} king is still in the centre ${rights}.`;
  }
  if (king[1] !== home) return `${capital(me.own)} king is out on ${king}.`;
  const cover = kingCover(fen, color).length;
  const open = isOpenFile(fen, king);
  return `${capital(me.own)} king on ${king} has ${cover === 0 ? "no pawns" : cover === 1 ? "one pawn" : `${cover === 2 ? "two" : "three"} pawns`} in front of it${open ? " and stands on an open file" : ""}.`;
};

const describeDevelopment = (fen: string, color: Color, voice: Voice) => {
  const waiting = piecesOf(fen, color).filter(({ type, square }) =>
    HOME[color][type]?.includes(square)
  );
  return waiting.length
    ? `Not in the game yet: ${list(waiting.map((p) => named(p, voice)))}.`
    : "";
};

const describeMaterial = (fen: string, color: Color, voice: Voice) => {
  const lead = material(fen, color);
  const me = sideFor(lead >= 0 ? color : other(color), voice);
  const size = Math.abs(lead);
  if (size === 0) return "Material is equal.";
  const what =
    size === 1
      ? "a pawn"
      : size === 2
        ? "two pawns"
        : size === 3
          ? "about a piece"
          : size <= 5
            ? "about a rook"
            : "a lot of material";
  return `${me.name} ${me.verb("are", "is")} up ${what}.`;
};

/** Material, kings, pieces still at home and pawns that could run. */
export const describeBoard = (
  fen: string,
  color: Color,
  voice: Voice
): string => {
  const isOpening = Number(fen.split(" ")[5]) <= 15;
  const passed = ([color, other(color)] as const).flatMap((side) =>
    piecesOf(fen, side).filter(
      (piece) =>
        piece.type === "p" &&
        isPassedPawn(fen, piece) &&
        (side === "w" ? piece.square[1] >= "5" : piece.square[1] <= "4")
    )
  );
  return [
    describeMaterial(fen, color, voice),
    describeKing(fen, color, voice),
    describeKing(fen, other(color), voice),
    ...(isOpening
      ? [
          describeDevelopment(fen, color, voice),
          describeDevelopment(fen, other(color), voice),
        ]
      : []),
    passed.length
      ? `No pawn can stop ${list(passed.map((p) => named(p, voice)))}: a passed pawn.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
};

/** Where a moved piece stands, and what it attacks and protects from there. */
export const describeReach = (move: Move, voice: Voice): string => {
  const isNew = ({ square }: PieceOn) =>
    square !== move.to &&
    attacks(move.after, move.to, square) &&
    !attacks(move.before, move.from, square);
  const targets = piecesOf(move.after, other(move.color)).filter(
    (piece) => piece.type !== "k" && isNew(piece)
  );
  const guarded = piecesOf(move.after, move.color).filter(
    (piece) => piece.type !== "k" && isNew(piece)
  );
  const parts = [
    targets.length && `attacks ${list(targets.map((p) => named(p, voice)))}`,
    guarded.length && `protects ${list(guarded.map((p) => named(p, voice)))}`,
  ].filter(Boolean);
  const piece = capital(named(pieceAt(move.after, move.to)!, voice));
  return `${piece} now ${parts.length ? parts.join(" and ") : "attacks nothing new"}.`;
};

/** What the moved piece was protecting and has now let go of. */
export const describeLetGo = (move: Move, voice: Voice): string => {
  const dropped = piecesOf(move.after, move.color).filter(
    ({ type, square }) =>
      type !== "k" &&
      square !== move.to &&
      attacks(move.before, move.from, square) &&
      !attacks(move.after, move.to, square) &&
      attackers(move.after, square, other(move.color)).length > 0
  );
  return dropped.length
    ? `It no longer protects ${list(dropped.map((p) => named(p, voice)))}.`
    : "";
};
