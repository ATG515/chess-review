import { Color, PieceSymbol } from "chess.js";
import { Outcome, PieceOn, Reason, Standing, Voice } from "./types";

export const NAMES: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

interface Side {
  /** "You", "Black", "They" */
  name: string;
  /** "your", "Black’s", "their" */
  own: string;
  /** "your" or "the", for right after the name: "Black moved the king" */
  my: string;
  /** "you", "Black", "them" */
  object: string;
  /** Picks the verb that fits: "you take", "Black takes". */
  verb: (plural: string, singular: string) => string;
}

export const sideFor = (color: Color, voice: Voice): Side => {
  const plural = (many: string) => many;
  if (voice.player === color) {
    return {
      name: "You",
      own: "your",
      my: "your",
      object: "you",
      verb: plural,
    };
  }
  if (voice.player && voice.opponentAsThey) {
    return {
      name: "They",
      own: "their",
      my: "their",
      object: "them",
      verb: plural,
    };
  }
  const name = color === "w" ? "White" : "Black";
  return {
    name,
    own: `${name}’s`,
    my: "the",
    object: name,
    verb: (_, one) => one,
  };
};

export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

export const midSentence = ({ name }: Side) =>
  name === "You" || name === "They" ? name.toLowerCase() : name;

/** Pawns need their square, because there are so many of them. */
const what = ({ type, square }: PieceOn) =>
  type === "p" ? `pawn on ${square}` : NAMES[type];

const pair = ([a, b]: [PieceOn, PieceOn]) =>
  a.type === b.type
    ? `both ${NAMES[a.type]}s`
    : `the ${NAMES[a.type]} and ${NAMES[b.type]}`;

/** Long counts mean little to a player, so they are left out. */
const inMoves = (count: number) => {
  if (count === 1) return " in one move";
  return count <= 5 ? ` in ${count} moves` : "";
};

/** "you are well ahead", without a capital or a full stop. */
export const toStandingClause = (standing: Standing, me: Side): string => {
  const are = `${midSentence(me)} ${me.verb("are", "is")}`;
  switch (standing) {
    case "winning":
      return `${are} well ahead`;
    case "ahead":
      return `${are} a little ahead`;
    case "level":
      return "the game is even";
    case "behind":
      return `${are} a little behind`;
    case "losing":
      return `${are} well behind`;
  }
};

/** Where a line leads, said after the sentence about its first move. */
export const toOutcomeSentence = (
  { standing, wins, loses, mate, isOver }: Outcome,
  mover: Color,
  voice: Voice
): string => {
  const me = sideFor(mover, voice);
  const them = sideFor(mover === "w" ? "b" : "w", voice);
  const some = (piece: PieceSymbol | "material") =>
    piece === "material" ? piece : `a ${NAMES[piece]}`;
  const stands = toStandingClause(standing, me);

  if (mate !== undefined) {
    const winner = mate > 0 ? me : them;
    return `${winner.name} can force checkmate${inMoves(Math.abs(mate))}.`;
  }
  const behind = standing === "behind" || standing === "losing";
  if (wins) {
    return `This line wins ${some(wins)}, ${behind ? "but" : "and"} ${stands}.`;
  }
  if (loses) {
    return `This line gives up ${some(loses)}, ${behind ? "and" : "but"} ${stands}.`;
  }
  return isOver ? `${capital(stands)}.` : `After this line, ${stands}.`;
};

/**
 * Every sentence the app can say about a move. "Mover" is the side that
 * played it. Keep each to one short sentence, and say only what the reason
 * proves.
 */
export const toSentence = (
  reason: Reason,
  mover: Color,
  voice: Voice
): string => {
  const me = sideFor(mover, voice);
  const them = sideFor(mover === "w" ? "b" : "w", voice);
  const Me = me.name;
  const they = midSentence(them);
  const My = capital(me.own);

  switch (reason.kind) {
    // What went wrong
    case "stalemate":
      return "That is stalemate, so the game is a draw.";
    case "allowsMate":
      if (reason.guard && reason.square) {
        return `${My} ${NAMES[reason.guard.type]} was guarding ${reason.square}, where ${they} can now checkmate.`;
      }
      return `Now ${they} can checkmate${inMoves(reason.inMoves)}.`;
    case "missedMate":
      return `${Me} missed a checkmate${inMoves(reason.inMoves)}.`;
    case "movedIntoAttack":
      return `${Me} put ${me.my} ${NAMES[reason.piece.type]} where ${they} can take it.`;
    case "badCapture":
      return `The ${what(reason.taken)} was protected, so ${they} can take back.`;
    case "leftUnguarded":
      return reason.alone
        ? `${Me} left ${me.my} ${what(reason.piece)} unguarded.`
        : `${My} ${NAMES[reason.guard.type]} stopped protecting the ${what(reason.piece)}.`;
    case "openedLine":
      return `Moving the ${NAMES[reason.moved.type]} lets ${them.object} take ${me.own} ${what(reason.piece)}.`;
    case "leftAttacked":
      return `${My} ${what(reason.piece)} was under attack and still is.`;
    case "canBeTaken":
      return `Now ${they} can take ${me.own} ${what(reason.piece)}.`;
    case "allowsFork":
      return `Now ${they} can attack ${pair(reason.targets)} together.`;
    case "allowsPromotion":
      return reason.byTaking
        ? `${capital(them.own)} pawn can take and become a queen.`
        : `Now ${they} can turn a pawn into a queen.`;
    case "allowsTrap":
      return `Now ${they} can trap ${me.own} ${NAMES[reason.piece.type]}.`;
    case "losesSoon":
      return `Now ${they} can win ${reason.piece ? `a ${NAMES[reason.piece.type]}` : "material"}.`;
    case "missedTakingBack":
      return `${Me} needed to take back on ${reason.square}.`;
    case "missedCapture":
      return `${Me} could have taken the ${what(reason.piece)}${reason.free ? " for free" : ""}.`;
    case "missedFork":
      return `${Me} could have attacked ${pair(reason.targets)} together.`;
    case "missedTrap":
      return `${Me} could have trapped the ${NAMES[reason.piece.type]}.`;
    case "missedPromotion":
      return `${Me} could have turned a pawn into a queen.`;
    case "missedWin":
      return `${Me} missed a way to win ${reason.piece ? `a ${NAMES[reason.piece.type]}` : "material"}.`;
    case "opensKing":
      return `${capital(they)} can take on ${reason.square} and open up ${me.own} king.`;
    case "lostCastling":
      return `${My} king can no longer castle.`;
    case "movedKingCover":
      return `That pawn was covering ${me.own} king.`;
    case "missedCastling":
      return reason.otherSide
        ? "Castling to the other side was better."
        : "Castling was better here.";
    case "betterMove":
      if (!reason.san) return "There was a stronger move here.";
      if (reason.slightly) return `${reason.san} was a little better.`;
      return reason.attacks
        ? `${reason.san} was better, and attacks the ${NAMES[reason.attacks.type]}.`
        : `${reason.san} was better here.`;

    // What a move does
    case "checkmate":
      return "Checkmate.";
    case "onlyMove":
      return `${My} only move.`;
    case "promotes":
      return `${My} pawn becomes a ${NAMES[reason.to]}.`;
    case "sacrifice":
      return `${Me} ${me.verb("offer", "offers")} a ${NAMES[reason.piece.type]}, and it works.`;
    case "forcesMate":
      return `${Me} can now force checkmate${inMoves(reason.inMoves)}.`;
    case "takesBack":
      return `${Me} ${me.verb("take", "takes")} back on ${reason.square}.`;
    case "wins":
      return `${Me} ${me.verb("win", "wins")} a ${NAMES[reason.piece.type]}.`;
    case "trades":
      return reason.gives === reason.takes
        ? `${Me} ${me.verb("trade", "trades")} ${NAMES[reason.gives]}s.`
        : `${Me} ${me.verb("trade", "trades")} a ${NAMES[reason.gives]} for a ${NAMES[reason.takes]}.`;
    case "takes":
      return `${Me} ${me.verb("take", "takes")} the ${what(reason.piece)}.`;
    case "castles":
      return `${Me} ${me.verb("castle", "castles")} to keep ${me.my} king safe.`;
    case "traps":
      return `${Me} ${me.verb("trap", "traps")} the ${NAMES[reason.piece.type]}.`;
    case "forks":
      return `${Me} ${me.verb("attack", "attacks")} ${pair(reason.targets)} together.`;
    case "leavesCheck":
      return reason.how === "king"
        ? `${My} king steps out of check.`
        : `${My} ${NAMES[reason.piece.type]} blocks the check.`;
    case "escapes":
      return `${My} ${NAMES[reason.piece.type]} gets out of danger.`;
    case "protects":
      return `${Me} ${me.verb("protect", "protects")} the ${what(reason.piece)}.`;
    case "attacks":
      return `${Me} ${me.verb("attack", "attacks")} the ${NAMES[reason.piece.type]}.`;
    case "pins":
      return `${Me} ${me.verb("pin", "pins")} the ${NAMES[reason.piece.type]} to the ${NAMES[reason.to.type]}.`;
    case "checks":
      return `${Me} ${me.verb("check", "checks")} the king.`;
    case "eyesWeakSquare":
      return `${My} bishop eyes ${reason.square}.`;
    case "develops":
      return `${My} ${NAMES[reason.piece.type]} joins the game.`;
    case "takesCentre":
      return `${My} pawn takes space in the centre.`;
    case "takesOpenFile":
      return `${My} rook takes the open file.`;
    case "pushesPassedPawn":
      return `${My} pawn moves closer to becoming a queen.`;
    case "keepsGuard":
      return `${My} ${NAMES[reason.guard.type]} stays and protects ${reason.piece ? `the ${what(reason.piece)}` : reason.square}.`;
    case "winsSoon":
      return `This wins ${reason.piece ? `a ${NAMES[reason.piece.type]}` : "material"}.`;
    case "onlyGoodMove":
      return "This was the only good move.";
    case "strongest":
      return "The strongest move here.";
    case "solid":
      return "A solid move.";
    case "bookMove":
      return "A well-known opening move.";
    case "attacksPawn":
      return `${Me} ${me.verb("attack", "attacks")} the ${what(reason.piece)}.`;
    case "backsUp":
      return `${My} ${NAMES[reason.guard.type]} backs up the ${what(reason.piece)}.`;
    case "opensPath":
      return `${Me} ${me.verb("open", "opens")} a path for ${me.my} ${NAMES[reason.piece.type]}.`;
    case "givesKingRoom":
      return `${My} king gets an escape square.`;
    case "movesKingUp":
      return `${My} king walks towards the centre.`;
    case "gainsReach":
      return `${My} ${NAMES[reason.piece.type]} reaches more squares from ${reason.piece.square}.`;
    case "gainsSpace":
      return `${My} pawn takes more space.`;
    case "goesTo":
      return `${My} ${NAMES[reason.piece.type]} goes to ${reason.piece.square}.`;

    // Said while the answer is still hidden
    case "somethingBetter":
      return "There is a stronger move.";
    case "hintGuard":
      return `Which piece can move without leaving ${reason.square} unprotected?`;
    case "hintMate":
      return "There is a checkmate to find.";
    case "hintStopMate":
      return `How can ${midSentence(me)} stop checkmate?`;
    case "hintCapture":
      return "Something can be taken.";
    case "hintFork":
      return "One move attacks two pieces.";
    case "hintUnderAttack":
      return `Which of ${me.own} pieces is in danger?`;
    case "hintCheck":
      return "Look for a check.";
    case "hintPiece":
      return reason.piece === "k" || reason.piece === "q"
        ? `Look at ${me.own} ${NAMES[reason.piece]}.`
        : `Look at ${me.own} ${NAMES[reason.piece]}s.`;
  }
};
