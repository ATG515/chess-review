import type { GameAnalysis, GameId, GameRecord, MoveQuality } from "@/core";
import { Chess, type PieceSymbol } from "chess.js";
import type { BlunderCause } from "./blunderCause";
import { getClock } from "./clock";
import { type Fault, readFault } from "./fault";
import { type MovedPiece, pieceOf } from "./pieces";

export type { MovedPiece } from "./pieces";

export type Stage = "opening" | "middlegame" | "endgame";
export type Standing = "better" | "level" | "worse";

/** What one checked game says about its player. Win chances are the player's. */
export interface GameMeasures {
  gameId: GameId;
  preset: GameAnalysis["preset"];
  version: number;
  accuracy: number;
  opponentAccuracy: number;
  highestWinChance: number;
  lowestWinChance: number;
  afterMove10: Standing | "over-early";
  intoEndgame: Standing | "no-endgame";
  /** How many moves the player made in each stage. */
  movesByStage: Record<Stage, number>;
  blunders: Blunder[];
  /** The player's move that cost the most, if a better one existed. */
  biggestDrop?: PlayedMove;
  /** Every move the player made, in order. */
  moves: MeasuredMove[];
}

export interface PlayedMove {
  /** Counted from 1, as in GameAnalysis. */
  ply: number;
  moveNumber: number;
  stage: Stage;
  /** The position before the move. */
  fen: string;
  /** In standard notation. */
  move: string;
  /** In engine notation. */
  bestMove?: string;
  winChanceBefore: number;
  winChanceAfter: number;
}

export interface MeasuredMove extends PlayedMove {
  /** Castling counts as a king move. */
  piece: MovedPiece;
  quality: MoveQuality;
  /** Whether the opponent had just blundered. */
  isAfterBlunder: boolean;
  /** For moves that could have been better. */
  fault?: Fault;
  /** Whether the opponent answered it well. Missing when they didn't answer. */
  wasPunished?: boolean;
  /** Missing when the site didn't save the clocks. */
  seconds?: number;
  secondsLeft?: number;
}

export interface Blunder extends PlayedMove {
  cause: BlunderCause;
}

const OPENING_PLIES = 20;
const ENDGAME_PIECES = 6;
const BETTER_FROM = 60;
const WORSE_FROM = 40;

export const CLEARLY_AHEAD = 80;
export const CLEARLY_BEHIND = 20;

/**
 * Undefined for a game between other people, or when the analysis doesn't
 * belong to the game. Replays the game, so don't call it on the page: use
 * `measureGames`.
 */
export const measureGame = (
  game: GameRecord,
  analysis: GameAnalysis
): GameMeasures | undefined => {
  const { userSide, moves } = game;
  const { positions } = analysis;
  if (!userSide || !moves.length || positions.length !== moves.length + 1) {
    return undefined;
  }

  // fens[ply] is the board after that ply, like positions[ply].
  const replayed = replay(game);
  if (!replayed) return undefined;
  const { fens, squares } = replayed;

  const winChances = positions.map(({ lines }) =>
    userSide === "white"
      ? lines[0].whiteWinChance
      : 100 - lines[0].whiteWinChance
  );
  const stages = getStages(fens);
  const endgameStart = stages.indexOf("endgame");

  const userMoves = analysis.moves
    .filter(({ side }) => side === userSide)
    .map((analysed) => ({
      quality: analysed.quality,
      played: {
        ply: analysed.ply,
        moveNumber: Number(fens[analysed.ply - 1].split(" ")[5]),
        stage: stages[analysed.ply - 1],
        fen: fens[analysed.ply - 1],
        move: moves[analysed.ply - 1],
        bestMove: analysed.bestMove,
        winChanceBefore: analysed.winChanceBefore,
        winChanceAfter: analysed.winChanceAfter,
      } satisfies PlayedMove,
    }));

  // Reading a fault replays engine lines, so only the moves that lost something.
  const faults = new Map(
    userMoves
      .filter(({ quality }) => LOST_SOMETHING.includes(quality))
      .map(({ played: { ply } }) => [
        ply,
        readFault(
          fens[ply - 1],
          fens[ply],
          squares[ply - 1],
          positions[ply - 1].lines[0],
          positions[ply].lines[0]
        ),
      ])
  );

  const countMoves = (stage: Stage) =>
    userMoves.filter(({ played }) => played.stage === stage).length;

  const clock = getClock(game);
  const qualities = new Map(analysis.moves.map((m) => [m.ply, m.quality]));

  return {
    gameId: game.id,
    preset: analysis.preset,
    version: analysis.version,
    accuracy: analysis.accuracy[userSide],
    opponentAccuracy:
      analysis.accuracy[userSide === "white" ? "black" : "white"],
    highestWinChance: Math.max(...winChances),
    lowestWinChance: Math.min(...winChances),
    afterMove10:
      moves.length > OPENING_PLIES
        ? getStanding(winChances[OPENING_PLIES])
        : "over-early",
    intoEndgame:
      endgameStart === -1
        ? "no-endgame"
        : getStanding(winChances[endgameStart]),
    movesByStage: {
      opening: countMoves("opening"),
      middlegame: countMoves("middlegame"),
      endgame: countMoves("endgame"),
    },
    blunders: userMoves
      .filter(({ quality }) => quality === "blunder")
      .map(({ played }) => ({
        ...played,
        cause: faults.get(played.ply)?.cause ?? "weakened-position",
      })),
    biggestDrop: userMoves
      .filter(({ quality }) => !NOTHING_BETTER.includes(quality))
      .map(({ played }) => played)
      .reduce<PlayedMove | undefined>(
        (biggest, played) =>
          getDrop(played) > (biggest ? getDrop(biggest) : 0) ? played : biggest,
        undefined
      ),
    moves: userMoves.map(({ quality, played }) => ({
      ...played,
      quality,
      piece: getPiece(played.move),
      isAfterBlunder: qualities.get(played.ply - 1) === "blunder",
      fault: faults.get(played.ply),
      wasPunished: wasGood(qualities.get(played.ply + 1)),
      ...clock?.readMove(played.ply),
    })),
  };
};

const getPiece = (move: string): MovedPiece => {
  if (move.startsWith("O")) return "king";
  return /^[NBRQK]/.test(move)
    ? pieceOf(move[0].toLowerCase() as PieceSymbol)
    : "pawn";
};

const LOST_SOMETHING: MoveQuality[] = [
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

const wasGood = (quality: MoveQuality | undefined) =>
  quality && !LOST_SOMETHING.includes(quality);

/** Practising these would have no answer. */
const NOTHING_BETTER = ["brilliant", "great", "best", "forced", "book"];

export const getDrop = (move: PlayedMove): number =>
  move.winChanceBefore - move.winChanceAfter;

/** The board before each move and after the last, and where each move went. */
const replay = ({
  moves,
  startFen,
}: GameRecord): { fens: string[]; squares: string[] } | undefined => {
  try {
    const board = new Chess(startFen);
    const fens = [board.fen()];
    const squares = moves.map((move) => {
      const { to } = board.move(move);
      fens.push(board.fen());
      return to;
    });
    return { fens, squares };
  } catch {
    return undefined;
  }
};

/** The opening is moves 1 to 10. The endgame is what follows with few pieces. */
const getStage = (fen: string, pliesPlayed: number): Stage => {
  if (pliesPlayed < OPENING_PLIES) return "opening";
  const pieces = fen.split(" ")[0].match(/[nbrq]/gi)?.length ?? 0;
  return pieces <= ENDGAME_PIECES ? "endgame" : "middlegame";
};

/** The stage each move was played in. `fens` starts before the first move. */
export const getStages = (fens: string[]): Stage[] =>
  fens.slice(0, -1).map(getStage);

export const getStanding = (winChance: number): Standing => {
  if (winChance >= BETTER_FROM) return "better";
  if (winChance <= WORSE_FROM) return "worse";
  return "level";
};
