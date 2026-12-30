import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Chess, type Move } from "chess.js";
import { useRouter } from "next/router";
import {
  createTestStorage,
  ENDGAME_TYPES,
  type EndgamePosition,
  EndgameSession,
  type EndgameSessionOptions,
  type EndgameState,
  type EndgameType,
  type HalfwayTest,
  loadEndgames,
} from "@/lib/endgames";
import { ComputerPlayer } from "@/lib/play/computerPlayer";
import { getLegalMoves } from "@/lib/play/legalMoves";
import { type EndgameProgress, progress } from "@/lib/progress";
import type { BoardMove, EndgameStatus } from "@/ui";
import { useBoardKeys } from "../useBoardKeys";
import { BoardReader } from "./boardReader";
import { labelOf } from "./words";

export const testStorage = createTestStorage();

/** What the player has done with every endgame. Undefined while it is read. */
export function useEndgameProgress(): EndgameProgress[] | undefined {
  const [known, setKnown] = useState<EndgameProgress[]>();
  useEffect(() => {
    let wanted = true;
    const read = () =>
      progress.listEndgames().then(
        (endgames) => {
          if (wanted) setKnown(endgames);
        },
        (error) => {
          console.error(error);
          // The endgames work without it.
          if (wanted) setKnown((before) => before ?? []);
        }
      );
    void read();
    const stop = progress.subscribeEndgames(() => void read());
    return () => {
      wanted = false;
      stop();
    };
  }, []);
  return known;
}

/** Saves in the background. The game goes on when that fails. */
export const saveQuietly = (saving: Promise<unknown>) =>
  void saving.catch(console.error);

export const statusOf = (
  known: EndgameProgress[],
  id: string
): EndgameStatus | undefined => {
  const one = known.find(({ endgame }) => endgame === id);
  if (one?.passedAt) return "passed";
  return one?.learntAt ? "learnt" : undefined;
};

/** The type that a position belongs to. */
export const findType = (id: unknown): EndgameType | undefined =>
  ENDGAME_TYPES.find(({ positions }) => positions.some((one) => one.id === id));

/** Undefined while it loads. */
export function useEndgame(
  id: string | undefined
): EndgamePosition | "failed" | undefined {
  const type = findType(id)?.id;
  const [loaded, setLoaded] = useState<{
    type: string;
    positions: EndgamePosition[] | "failed";
  }>();
  useEffect(() => {
    if (!type) return;
    let wanted = true;
    loadEndgames(type).then(
      (positions) => {
        if (wanted) setLoaded({ type, positions });
      },
      (error) => {
        console.error(error);
        if (wanted) setLoaded({ type, positions: "failed" });
      }
    );
    return () => {
      wanted = false;
    };
  }, [type]);
  if (!type || loaded?.type !== type) return undefined;
  const { positions } = loaded;
  return positions === "failed"
    ? positions
    : (positions.find((one) => one.id === id) ?? "failed");
}

/** Read once, when the screen opens. */
export const useHalfwayTest = (id: string): HalfwayTest | undefined =>
  useState(() => testStorage.load(id))[0];

/** The address says where Learn starts. */
export function useMovesInAddress(): string[] {
  const { moves } = useRouter().query;
  return typeof moves === "string" && moves ? moves.split(".") : [];
}

/** One game. The options are read once, when the screen opens. */
export function useEndgameSession(
  options: Omit<EndgameSessionOptions, "computer" | "reader">
): { session: EndgameSession; state: EndgameState } {
  const [session] = useState(
    () =>
      new EndgameSession({
        ...options,
        computer: new ComputerPlayer(),
        reader: new BoardReader(),
      })
  );
  const state = useSyncExternalStore(
    session.subscribe,
    session.getState,
    session.getState
  );
  useEffect(() => {
    session.open();
    return () => session.close();
  }, [session]);
  return { session, state };
}

const LETTER: Record<string, string> = {
  queen: "q",
  rook: "r",
  bishop: "b",
  knight: "n",
};

export interface ShownBoard {
  /** How many moves are on the board that is shown. */
  ply: number;
  isLatest: boolean;
  fen: string;
  /** Every board up to the one that is shown. */
  fens: string[];
  last?: Move;
  /** "3.Kd5", or "Start". */
  label: string;
  show: (ply: number) => void;
  flipped: boolean;
  onFlip: () => void;
  steps: {
    onFirst: () => void;
    onPrevious: () => void;
    onNext: () => void;
    onLast: () => void;
  };
}

/** Looking back through the moves. A new move brings the latest board back. */
export function useShownBoard(
  { fen: start, side }: EndgamePosition,
  moves: Move[],
  /** The board to show until the player steps. */
  resting = moves.length
): ShownBoard {
  const [picked, setPicked] = useState<{ ply: number; key: string }>();
  const [flipped, setFlipped] = useState(false);
  const key = `${resting} ${moves.map(({ lan }) => lan).join(" ")}`;
  const ply = picked?.key === key ? picked.ply : resting;
  const show = (next: number) =>
    setPicked({ ply: Math.max(0, Math.min(next, moves.length)), key });
  const steps = {
    onFirst: () => show(0),
    onPrevious: () => show(ply - 1),
    onNext: () => show(ply + 1),
    onLast: () => show(moves.length),
  };
  const onFlip = useCallback(() => setFlipped((now) => !now), []);
  useBoardKeys({
    ArrowLeft: steps.onPrevious,
    ArrowRight: steps.onNext,
    Home: steps.onFirst,
    End: steps.onLast,
    f: onFlip,
  });
  const fens = [start, ...moves.slice(0, ply).map(({ after }) => after)];
  const last = moves[ply - 1];
  return {
    ply,
    isLatest: ply === moves.length,
    fen: fens[ply],
    fens,
    last,
    label: last ? labelOf(side, ply, last.san) : "Start",
    show,
    flipped,
    onFlip,
    steps,
  };
}

/** Lets the player move on this board, while it is theirs to play from. */
export function useMoves(
  fen: string,
  canMove: boolean,
  play: (uci: string) => void
) {
  const legalMoves = useMemo(
    () => (canMove ? getLegalMoves(new Chess(fen)) : undefined),
    [fen, canMove]
  );
  return {
    legalMoves,
    onMove: ({ from, to, promotion }: BoardMove) =>
      play(`${from}${to}${promotion ? LETTER[promotion] : ""}`),
  };
}
