import { useRouter } from "next/router";
import { useEffect, useMemo, useRef, useState } from "react";
import { routes } from "@/config/routes";
import {
  getLevel,
  getTimeControl,
  NORMAL_START,
  type PlayedMove,
  type PlayState,
  type PromotionPiece,
  readStartPosition,
} from "@/lib/play";
import { getPremoves } from "@/lib/play/premoves";
import { usePlaySession } from "@/lib/play/react";
import { progress } from "@/lib/progress";
import { useFrame } from "@/screens/frame";
import { useBoardKeys } from "@/screens/useBoardKeys";
import {
  Board,
  BoardLayout,
  type BoardMove,
  formatClock,
  GameResult,
  IconButton,
  MovesGrid,
  MoveStrip,
  PlayActions,
  PlayerRow,
} from "@/ui";
import { AfterGame, ComputerStopped, GamePanel } from "./GamePanel";
import { GameStatus } from "./GameStatus";
import { findOpening, loadOpenings } from "../openingNames";
import { boardLabel, positionAt, rememberPosition } from "./positions";
import { SetUp, type StartFrom } from "./SetUp";
import { TimedPlayerRow } from "./TimedPlayerRow";
import { useGlide } from "./useGlide";
import { useIsDesktop } from "./useIsDesktop";
import { usePlayer } from "./usePlayer";
import { usePlaySettings } from "./usePlaySettings";

const PROMOTION: Record<NonNullable<BoardMove["promotion"]>, PromotionPiece> = {
  queen: "q",
  rook: "r",
  bishop: "b",
  knight: "n",
};

const PREMOVE_PAUSE = 220;

const describeUnfinished = ({
  level,
  moveNumber,
  secondsLeft,
}: NonNullable<PlayState["unfinished"]>) =>
  [
    `Computer ${getLevel(level).rating}`,
    `move ${moveNumber}`,
    secondsLeft !== undefined && `${formatClock(secondsLeft)} left`,
  ]
    .filter(Boolean)
    .join(", ");

/** Setting up, the game and its result. The board stays, the rest changes. */
export function PlayScreen() {
  const player = usePlayer();
  const playerNow = useRef(player);
  useEffect(() => {
    playerNow.current = player;
  });
  const [options] = useState(() => ({
    gameStore: progress,
    getPlayer: () => playerNow.current,
    findOpening,
  }));
  const { state, session } = usePlaySession(options);
  const choices = usePlaySettings(player.rating);
  const [startFrom, setStartFrom] = useState<StartFrom>("start");
  const [position, setPosition] = useState("");
  const [showPositionError, setShowPositionError] = useState(false);

  const { phase, moves, settings } = state;
  const settingUp = phase === "setup";
  const over = phase === "over";
  const lastMove = moves.at(-1);

  // Which move is on the board, and which way round. Both start afresh with
  // each game, and a new move always brings the board back to it.
  const [view, setView] = useState({
    game: state.gameId,
    count: moves.length,
    ply: moves.length,
    flipped: false,
    promoting: false,
  });
  if (view.game !== state.gameId || view.count !== moves.length) {
    setView({
      game: state.gameId,
      count: moves.length,
      ply: moves.length,
      flipped: view.game === state.gameId && view.flipped,
      promoting: false,
    });
  }
  const ply = Math.min(view.ply, moves.length);
  const live = ply === moves.length;
  const [first] = moves;
  const startsAt = first && {
    number: first.moveNumber,
    black: first.side === "black",
  };
  const step = (to: number) =>
    setView((now) => ({
      ...now,
      ply: Math.max(0, Math.min(now.count, to)),
    }));
  // A move lined up while the computer thinks. It counts for one turn only.
  const [planned, setPlanned] = useState<{
    game: string | undefined;
    count: number;
    move: BoardMove;
  }>();
  const premove =
    planned &&
    planned.game === state.gameId &&
    (planned.count === moves.length || planned.count + 1 === moves.length)
      ? planned.move
      : undefined;
  const premoves = useMemo(
    () =>
      phase === "computerTurn" && state.fen && state.userSide
        ? getPremoves(state.fen, state.userSide === "white" ? "w" : "b")
        : undefined,
    [phase, state.fen, state.userSide]
  );
  const play = ({ from, to, promotion }: BoardMove) =>
    session.move(from, to, promotion && PROMOTION[promotion]);
  useEffect(() => {
    if (phase !== "playerTurn" || !premove) return;
    // Long enough to see what the computer played.
    const timer = setTimeout(() => {
      const { from, to, promotion } = premove;
      session.move(from, to, promotion && PROMOTION[promotion]);
      setPlanned(undefined);
    }, PREMOVE_PAUSE);
    return () => clearTimeout(timer);
  }, [phase, premove, session]);

  const flip = () => setView((now) => ({ ...now, flipped: !now.flipped }));

  useEffect(() => {
    if (lastMove && state.fen) rememberPosition(lastMove, state.fen);
  }, [lastMove, state.fen]);

  const read = readStartPosition(position);
  const startFen = startFrom === "own" && read.ok ? read.fen : NORMAL_START;
  const shown = moves[ply - 1];
  const fen = settingUp
    ? startFen
    : live
      ? (state.fen ?? NORMAL_START)
      : positionAt(settings?.startFen ?? NORMAL_START, moves, ply);

  const userSide = settingUp
    ? choices.side === "black"
      ? "black"
      : "white"
    : state.userSide;
  const computerSide = userSide === "white" ? "black" : "white";
  const bottom = view.flipped && !settingUp ? computerSide : userSide;

  const start = () => {
    if (startFrom === "own" && !read.ok) {
      setShowPositionError(true);
      return;
    }
    choices.remember();
    session.start({
      level: choices.level,
      side: choices.side,
      startFen,
      ...(choices.time !== "none" && { timeControl: choices.time }),
    });
  };
  const leave = () => session.leave();

  useEffect(() => {
    if (!settingUp) loadOpenings().catch(console.error);
  }, [settingUp]);

  // "Play the computer" in the menu goes back to setting up.
  const { events } = useRouter();
  useEffect(() => {
    const onArrive = (url: string) => {
      if (url === routes.play) session.leave();
    };
    events.on("routeChangeComplete", onArrive);
    return () => events.off("routeChangeComplete", onArrive);
  }, [events, session]);

  useBoardKeys(
    settingUp
      ? {}
      : {
          ArrowLeft: () => step(ply - 1),
          ArrowRight: () => step(ply + 1),
          f: flip,
        }
  );

  // The board gets the room while a game is open.
  useFrame({ board: !settingUp, tabBar: settingUp });
  const desktop = useIsDesktop();
  const column = useRef<HTMLDivElement>(null);
  useGlide(column, settingUp ? "setup" : "game");

  const level = getLevel(settingUp ? choices.level : settings!.level);
  const thinking = phase === "computerTurn" && !state.computerFailed;
  const status = over
    ? "Game over"
    : state.computerFailed
      ? "Something went wrong"
      : thinking
        ? "Computer is thinking"
        : view.promoting
          ? "Choose a piece"
          : "Your move";

  // Before the game it shows the time that was chosen.
  const clock = useMemo(
    () =>
      !settingUp
        ? state.clock
        : choices.time === "none"
          ? undefined
          : { leftMs: getTimeControl(choices.time).start * 1000 },
    [settingUp, state.clock, choices.time]
  );
  const you = {
    name: "You",
    rating: player.rating,
    side: userSide,
    fen: settingUp ? undefined : fen,
  };
  const rows = {
    [computerSide]: (
      <PlayerRow
        name="Computer"
        rating={level.rating}
        side={computerSide}
        fen={settingUp ? undefined : fen}
      />
    ),
    [userSide]: clock ? (
      <TimedPlayerRow {...you} clock={clock} />
    ) : (
      <PlayerRow {...you} />
    ),
  };
  const top = bottom === "white" ? "black" : "white";

  const sans = useMemo(() => moves.map((move) => move.san), [moves]);
  const actions = (
    <PlayActions
      canUndo={state.canUndo}
      onUndo={() => session.undo()}
      onResign={() => session.resign()}
      onFlip={flip}
      fullWidth={!desktop}
    />
  );
  const notice = state.computerFailed && (
    <ComputerStopped onRetry={() => session.retry()} />
  );
  const result = state.outcome && (
    <GameResult
      layout={desktop ? "panel" : "phone"}
      outcome={state.outcome.result}
      ending={state.outcome.ending}
      reviewHref={
        state.gameId && state.saved !== "skipped"
          ? routes.game(state.gameId)
          : undefined
      }
      problem={
        state.saved === "failed"
          ? {
              text: "This game couldn’t be saved, so it can’t be reviewed yet.",
              onRetry: () => session.retry(),
            }
          : undefined
      }
      onPlayAgain={() => session.playAgain()}
      onChangeLevel={desktop ? undefined : leave}
    />
  );

  const header = settingUp ? (
    <h1 className="type-h1 text-primary">Play the computer</h1>
  ) : (
    !desktop && (
      <div className="flex items-center gap-12">
        <IconButton
          icon="arrow-left"
          label="Back"
          variant="secondary"
          onClick={leave}
        />
        <GameStatus text={status} thinking={thinking} size="phone" />
      </div>
    )
  );

  const board = (
    <div
      ref={column}
      className={
        settingUp ? "hidden flex-col gap-8 desktop:flex" : "flex flex-col gap-8"
      }
    >
      {rows[top]}
      <Board
        fen={fen}
        game={state.gameId}
        orientation={bottom}
        label={boardLabel(shown, bottom)}
        lastMove={shown && { from: shown.from, to: shown.to }}
        legalMoves={
          settingUp || over || !live
            ? undefined
            : (premoves ?? state.legalMoves)
        }
        movable={premoves && live ? userSide : undefined}
        premove={live ? premove : undefined}
        onMove={(move) => {
          if (phase === "playerTurn") play(move);
          else setPlanned({ game: state.gameId, count: moves.length, move });
        }}
        onCancelPremove={() => setPlanned(undefined)}
        onPromoting={(promoting) => setView((now) => ({ ...now, promoting }))}
      />
      {rows[bottom]}
    </div>
  );

  const panel = settingUp ? (
    <div className="flex h-full flex-col">
      {/* As tall as the title, so the panel starts level with the board. */}
      <div aria-hidden className="invisible hidden pb-28 type-h1 desktop:block">
        Play
      </div>
      <SetUp
        level={choices.level}
        onLevel={(id) => choices.pick({ level: id })}
        side={choices.side}
        onSide={(side) => choices.pick({ side })}
        time={choices.time}
        onTime={(time) => choices.pick({ time })}
        startFrom={startFrom}
        onStartFrom={setStartFrom}
        position={position}
        onPosition={(text) => {
          setPosition(text);
          setShowPositionError(false);
        }}
        onPositionLeft={() => setShowPositionError(position.trim() !== "")}
        positionError={showPositionError && !read.ok ? read.message : undefined}
        unfinished={state.unfinished && describeUnfinished(state.unfinished)}
        onResume={() => session.resume()}
        onStart={start}
      />
    </div>
  ) : desktop ? (
    <GamePanel
      status={status}
      thinking={thinking}
      notice={notice}
      result={result}
      moves={
        <MovesGrid
          white={userSide === "white" ? "You" : "Computer"}
          black={userSide === "white" ? "Computer" : "You"}
          moves={moves as PlayedMove[]}
          ply={ply}
          startsAt={startsAt}
          onSelect={step}
        />
      }
      actions={
        over ? <AfterGame onChangeLevel={leave} onFlip={flip} /> : actions
      }
    />
  ) : (
    <div className="flex flex-col gap-16">
      {notice}
      {result ?? (
        <div className="rounded-xl bg-surface p-8 shadow-elevation-1">
          {actions}
        </div>
      )}
    </div>
  );

  return (
    <>
      <BoardLayout
        header={header}
        board={board}
        controls={
          !settingUp &&
          !desktop && (
            <MoveStrip
              moves={sans}
              ply={ply}
              startsAt={startsAt}
              onSelect={step}
            />
          )
        }
        panel={panel}
      />
      {!settingUp && (
        <p role="status" className="sr-only">
          {lastMove?.by === "computer" && `Computer played ${lastMove.san}. `}
          {!over && status}
        </p>
      )}
    </>
  );
}
