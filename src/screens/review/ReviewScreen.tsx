import { Chess } from "chess.js";
import { useRouter } from "next/router";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { routes } from "@/config/routes";
import type { GameAnalysis, GameId, GameRecord } from "@/core";
import { replay } from "@/lib/engine/analyseGame";
import { getLegalMoves } from "@/lib/play/legalMoves";
import {
  Board,
  BoardActions,
  BoardControlBar,
  type BoardControlBarProps,
  BoardHeader,
  BoardLayout,
  type BoardMove,
  Button,
  EmptyState,
  EvalBar,
  GameGraph,
  GameStageCard,
  Headline,
  IconButton,
  Menu,
  type MenuEntry,
  MoveStrip,
  MovesGrid,
  PlayerRow,
  ProgressBar,
  showToast,
  Skeleton,
  Tabs,
} from "@/ui";
import { useBoardKeys } from "../useBoardKeys";
import { AnalysisPanel } from "./AnalysisPanel";
import { copyBoardImage } from "./boardImage";
import {
  clocksAt,
  couldBeBetter,
  isMistake,
  momentsOf,
  moveLabel,
  moveNumber,
  nearSide,
  notable,
  otherSide,
  playerName,
  subtitleOf,
  titleOf,
} from "./describe";
import { LabelFeedback } from "./LabelFeedback";
import { MomentsPanel } from "./MomentsPanel";
import { OverviewPanel } from "./OverviewPanel";
import { stageAt, type StageOfGame, stagesOf } from "./stages";
import {
  addToPath,
  boardOfGame,
  type Path,
  pathOf,
  type Played,
  reviewReducer,
  START,
} from "./reviewState";
import { useMoveJudge } from "../useMoveJudge";
import { type Review, useGameAnalysis } from "./useGameAnalysis";
import { useAnswer, useCommentary } from "./useCommentary";
import { useLabelCorrections } from "./useLabelCorrections";
import { ownMoveOn, useOwnMoves } from "./useOwnMoves";
import { usePractised } from "./usePractised";
import { boardFor } from "./boardFor";
import { useStartChecks } from "../game-checks";
import { isHabit } from "../habit";

/** How long each move of a line stays on the board while it plays. */
const LINE_PACE = 1500;

const QUALITY_NOTE = {
  brilliant: "Brilliant move",
  great: "Great move",
  best: "Best move",
  excellent: "Excellent move",
  good: "Good move",
  inaccuracy: "Inaccuracy",
  mistake: "Miss",
  blunder: "Blunder",
  forced: "Only move",
  book: "Book move",
};

export function ReviewScreen({ id }: { id: GameId | undefined }) {
  const { review, carryOn } = useGameAnalysis(id);
  // After a reload here, the games still have to be checked.
  useStartChecks();
  if (review.phase === "missing") {
    return (
      <EmptyState
        icon="search"
        title="We can’t find"
        accent="this game."
        body="It may belong to another account, or have been removed."
        action={{ label: "Back to Review games", href: routes.games }}
      />
    );
  }
  // Reading a saved game takes a moment too short for a loading picture.
  if (review.phase === "opening") return null;
  return <OpenReview key={review.game.id} review={review} carryOn={carryOn} />;
}

type OpenedReview = Exclude<Review, { phase: "missing" | "opening" }>;

function OpenReview({
  review,
  carryOn,
}: {
  review: OpenedReview;
  carryOn: () => void;
}) {
  const router = useRouter();
  const { game } = review;
  const analysis = review.phase === "ready" ? review.analysis : undefined;
  const near = nearSide(game);

  const [state, dispatch] = useReducer(reviewReducer, START, (start) => {
    // Links from Home open the game at one move.
    const at = Number(router.query.move);
    return at > 0 && at <= game.moves.length
      ? reviewReducer(start, { type: "goTo", ply: at })
      : start;
  });
  const { habit } = router.query;
  const back = isHabit(habit)
    ? { label: "Back to the list", href: routes.habit(habit) }
    : { label: "Back to Review games", href: routes.games };
  const [orientation, setOrientation] = useState(near);
  const [isAsking, setAsking] = useState(false);
  const { ply, mode } = state;

  const replayed = useMemo(() => replay(game), [game]);
  const { fens, uciMoves } = replayed;
  const { yours, correct } = useLabelCorrections(game, analysis, replayed);
  const toExplain = useMemo(
    () => analysis && { fens, uciMoves, userSide: game.userSide, analysis },
    [analysis, fens, uciMoves, game]
  );
  const about = useMemo(
    () => ({
      winner: game.winner,
      ending: game.ending,
      clocks: game.clocks,
      timeControl: game.timeControl,
    }),
    [game]
  );
  const stages = useMemo(
    () => (toExplain ? stagesOf(game, toExplain) : []),
    [game, toExplain]
  );
  const { comments, summary, moments, ask } = useCommentary(toExplain, about);
  const comment = comments[ply];
  const { warmUp, judge } = useMoveJudge();
  const path = pathOf(mode);
  const verdictOn = useOwnMoves({
    path,
    fens,
    judge,
    ask,
    ready: Boolean(analysis),
  });
  const linesOn = (of: typeof state) => {
    const own = pathOf(of.mode);
    if (!own) return comments[boardOfGame(of)]?.lines;
    const verdict = verdictOn(own);
    return verdict === "failed" ? undefined : verdict?.comment.lines;
  };
  const lines = linesOn(state);
  const lineQuestion = () => {
    if (mode.kind !== "line") return undefined;
    const { base, index } = mode;
    if (!mode.path) return { base, index };
    const own = ownMoveOn(mode.path, fens, verdictOn(mode.path));
    return own && { after: own, index };
  };
  const lineComment = useAnswer(ask, "line", lineQuestion());
  const hint = useAnswer(
    ask,
    "hint",
    mode.kind === "try" ? { ply } : undefined
  );
  const move = analysis?.moves[ply - 1];
  const bestMove =
    move?.bestMove !== uciMoves[ply - 1] ? move?.bestMove : undefined;
  const isYours = game.userSide === null || move?.side === game.userSide;
  const canTry = Boolean(bestMove) && isYours && couldBeBetter(move?.quality);
  const { plies, practised } = usePractised(game.id);
  const isPractised = canTry && plies.has(ply);
  // Your own better move stays off the board until you have looked for it.
  const isShown = isYours ? isPractised : isMistake(move?.quality);
  const missed =
    bestMove && isShown
      ? { bestMove, line: comments[ply - 1]?.lines[0] }
      : undefined;

  const board = boardFor({
    game,
    analysis,
    comment,
    lines,
    lineComment,
    verdictOn,
    state,
    fens,
    uciMoves,
    missed,
  });
  const { position, score, whiteWinChance, ...onBoard } = board;

  // The words may arrive a moment after the pieces, never the other way round.
  const shown = useDeferredValue(state);
  const shownComment = comments[shown.ply];

  const shownPath = pathOf(shown.mode);
  const line = mode.kind === "line" ? lines?.[mode.index] : undefined;
  const lineLength = line?.sans.length ?? 0;
  const playing = mode.kind === "line" && mode.playing;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => dispatch({ type: "tick", length: lineLength }),
      LINE_PACE
    );
    return () => clearInterval(timer);
  }, [playing, lineLength]);

  const trying = mode.kind === "try";
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  useEffect(() => {
    if (trying) void warmUp().catch(() => {});
  }, [trying, warmUp]);

  const tryMove = async (move: Played) => {
    dispatch({ type: "tried", tried: move });
    try {
      const found = await judge(fens[ply - 1], move.uci, () => isOpen.current);
      if (!found) return;
      const { after, quality } = found;
      const explanation = await ask("try", { ply, uci: move.uci, after });
      if (explanation.found) practised(ply, "found");
      dispatch({
        type: "tried",
        tried: { ...move, verdict: { explanation, quality, after } },
      });
    } catch {
      dispatch({ type: "tried", tried: { ...move, failed: true } });
    }
  };

  /** A move played on the board: the next one we know, or one of your own. */
  const playMove = (played: BoardMove) => {
    const move = playOn(board.fen, played);
    switch (mode.kind) {
      case "game":
        if (move.uci === uciMoves[ply]) return goTo(ply + 1);
        return explore({ base: ply, moves: [move], step: 1 });
      case "explore":
        return explore(addToPath(mode.path, move));
      case "try":
        if (!mode.tried) return void tryMove(move);
        return explore({ base: ply - 1, moves: [mode.tried, move], step: 2 });
      case "line": {
        if (!line) return;
        if (
          line.moves[mode.step + 1] === move.uci &&
          mode.step + 1 < lineLength
        )
          return stepLine(mode.step + 1);
        const { base } = mode;
        const own = mode.path?.moves.slice(0, mode.path.step) ?? [];
        const followed = line.boards
          .slice(0, mode.step + 1)
          .map((at, i) => ({ ...at, uci: line.moves[i], san: line.sans[i] }));
        const moves = [...own, ...followed, move];
        return explore({ base, moves, step: moves.length });
      }
    }
  };
  const explore = (path: Path) => dispatch({ type: "explore", path });

  const goTo = (next: number) => {
    if (next < 0 || next > game.moves.length) return;
    dispatch({ type: "goTo", ply: next });
  };
  // Before a line's first move is the board that it starts from.
  const stepLine = (step: number) => {
    if (step >= lineLength) return;
    if (step >= 0) dispatch({ type: "lineStep", step });
    else if (path) dispatch({ type: "closeLine" });
    else goTo(here);
  };
  const stepPath = (path: Path, step: number) => {
    if (step > path.moves.length) return;
    if (step > 0) explore({ ...path, step });
    else goTo(here);
  };
  const here = boardOfGame(state);
  const alongLine = mode.kind === "line" && line && mode;
  const alongPath = mode.kind === "explore" && mode.path;
  const steps = alongLine
    ? {
        atStart: false,
        atEnd: alongLine.step === lineLength - 1,
        onFirst: () => stepLine(-1),
        onPrevious: () => stepLine(alongLine.step - 1),
        onNext: () => stepLine(alongLine.step + 1),
        onLast: () => stepLine(lineLength - 1),
      }
    : alongPath
      ? {
          atStart: false,
          atEnd: alongPath.step === alongPath.moves.length,
          onFirst: () => stepPath(alongPath, 0),
          onPrevious: () => stepPath(alongPath, alongPath.step - 1),
          onNext: () => stepPath(alongPath, alongPath.step + 1),
          onLast: () => stepPath(alongPath, alongPath.moves.length),
        }
      : {
          atStart: here === 0,
          atEnd: here === game.moves.length,
          onFirst: () => goTo(0),
          onPrevious: () => goTo(here - 1),
          onNext: () => goTo(here + 1),
          onLast: () => goTo(game.moves.length),
        };

  const flip = () => setOrientation(otherSide);
  const copy = () =>
    copyBoardImage(board.fen, orientation).then(
      () => showToast({ message: "Board copied", tone: "success" }),
      () =>
        showToast({
          message: "Your browser didn’t allow copying",
          tone: "error",
        })
    );

  useBoardKeys({
    ArrowLeft: steps.onPrevious,
    ArrowRight: steps.onNext,
    Home: steps.onFirst,
    End: steps.onLast,
    f: flip,
    c: () => void copy(),
    Escape: () => {
      if (mode.kind === "line") dispatch({ type: "closeLine" });
      else if (mode.kind !== "game") dispatch({ type: "backToGame" });
    },
  });

  const showBest = () => {
    practised(ply, "shown");
    dispatch({ type: "openLine", index: 0, base: ply - 1 });
  };

  const leave = {
    label: "Back to the game",
    short: "Back",
    onSelect: () => dispatch({ type: "backToGame" }),
  };
  const tryIt = () => dispatch({ type: "try" });
  // An only move is a fact, so there is nothing to disagree about.
  const doubt = move &&
    move.quality !== "forced" && {
      label: "Wrong label?",
      short: "Wrong?",
      onSelect: () => setAsking(true),
      quiet: true,
    };
  // Every button of a try is under the board, with the main one always last.
  const underBoard = ((): Pick<BoardControlBarProps, "actions" | "note"> => {
    if (review.phase === "analysing") return { note: { text: "Analysing" } };
    if (review.phase === "stopped") return { note: { text: "Stopped" } };
    if (mode.kind === "line" || mode.kind === "explore") {
      return { actions: [leave] };
    }
    if (mode.kind === "try") {
      const { verdict, failed } = mode.tried ?? {};
      if (verdict?.explanation.found) return { actions: [leave] };
      const main =
        verdict || failed
          ? { label: "Try again", onSelect: tryIt }
          : { label: "Show the best move", onSelect: showBest };
      return { actions: [{ ...leave, quiet: true }, main] };
    }
    if (canTry) {
      const label = isPractised ? "Practise again" : "Try the best move";
      const main = { label, onSelect: tryIt, quiet: isPractised };
      return { actions: doubt ? [doubt, main] : [main] };
    }
    if (!move) return {};
    return {
      actions: doubt ? [doubt] : undefined,
      note: { text: QUALITY_NOTE[move.quality], quality: move.quality },
    };
  })();

  // Worked out after the pieces have started to move, to keep them smooth.
  const settled = useDeferredValue(board.fen);
  const known = useMemo(() => getLegalMoves(new Chess(settled)), [settled]);
  // One try at a time: the answer to the last one comes first.
  const waiting = mode.kind === "try" && mode.tried && !mode.tried.verdict;
  const legalMoves = waiting || settled !== board.fen ? NO_MOVES : known;

  const clocks = clocksAt(game, here);
  const player = (side: typeof near) => {
    const seconds = clocks[side];
    return (
      <div className="hidden tablet:block">
        <PlayerRow
          name={playerName(game, side)}
          side={side}
          rating={game[side].rating}
          fen={board.fen}
          clock={seconds === undefined ? undefined : { seconds }}
        />
      </div>
    );
  };

  const early = review.phase === "ready" ? undefined : review.early;
  const qualities = analysis?.moves.map(({ quality }) => quality) ?? early;
  const gridMoves = useMemo(
    () =>
      game.moves.map((san, i) => ({ san, quality: notable(qualities?.[i]) })),
    // The list only changes when the analysis does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, analysis, early]
  );

  const sideLines = state.sideLines.map(({ base, moves }) => ({
    base,
    moves: moves.map(({ san }, i) => {
      const verdict = verdictOn({ base, moves, step: i + 1 });
      const judged = verdict !== "failed" ? verdict : undefined;
      return { san, quality: notable(judged?.quality) };
    }),
    step: path?.moves === moves ? path.step : undefined,
  }));

  // On a phone, the row of moves follows the board out of the game.
  const own = path
    ? path.moves.slice(0, alongPath ? undefined : path.step)
    : [];
  const startsAt = moveNumber(game, 1);
  const strip = {
    startsAt,
    moves: [
      ...(path || alongLine ? game.moves.slice(0, here) : game.moves),
      ...own.map(({ san }) => san),
      ...(alongLine && line ? line.sans : []),
    ],
    ply: here + (path?.step ?? 0) + (alongLine ? alongLine.step + 1 : 0),
    onSelect: (next: number) => {
      const after = next - here;
      if (after <= 0) goTo(next);
      else if (alongLine && after > own.length)
        stepLine(after - own.length - 1);
      else if (path) stepPath(path, after);
      else goTo(next);
    },
  };

  return (
    <BoardLayout
      header={
        <BoardHeader
          title={titleOf(game)}
          subtitle={subtitleOf(game)}
          shortSubtitle={subtitleOf(game, true)}
          backLabel={back.label}
          onBack={() => void router.push(back.href)}
          actions={
            <Menu
              align="end"
              trigger={<IconButton icon="more" label="More" />}
              items={menuFor(game)}
            />
          }
        />
      }
      above={player(otherSide(orientation))}
      below={player(orientation)}
      side={
        <EvalBar
          score={score}
          whiteWinChance={whiteWinChance}
          orientation={orientation}
        />
      }
      board={
        <Board
          {...onBoard}
          orientation={orientation}
          label={[
            `Board, ${position}, ${orientation === "white" ? "White" : "Black"} at the bottom`,
            onBoard.missed &&
              missed?.line &&
              `the best move was ${missed.line.sans[0]}`,
          ]
            .filter(Boolean)
            .join(", ")}
          legalMoves={legalMoves}
          onMove={playMove}
        />
      }
      controls={
        <>
          <div className="hidden tablet:block">
            <BoardControlBar
              position={position}
              {...steps}
              onFlip={flip}
              onCopy={() => void copy()}
              {...underBoard}
            />
          </div>
          <div className="flex flex-col gap-12 tablet:hidden">
            <MoveStrip {...strip} />
            <BoardActions {...underBoard} wide />
          </div>
          {move && (
            <LabelFeedback
              open={isAsking}
              onClose={() => setAsking(false)}
              move={moveLabel(game, ply, game.moves[ply - 1])}
              ours={move.quality}
              yours={yours.get(ply)}
              onSave={(quality) => correct(ply, quality)}
            />
          )}
        </>
      }
      panel={
        <div className="board-panel flex flex-col gap-12 desktop:absolute desktop:inset-0">
          <div className="hidden rounded-xl border border-subtle bg-surface p-12 tablet:block">
            {analysis ? (
              <Graph
                analysis={analysis}
                ply={here}
                startsAt={startsAt}
                valueText={position}
                onSelect={goTo}
              />
            ) : (
              <div className="h-104">
                <Skeleton shape="block" />
              </div>
            )}
          </div>
          <div className="hidden tablet:moves-above">
            <MoveStrip {...strip} />
          </div>
          <div className="flex min-h-0 flex-1 gap-12">
            {/* "relative" keeps hidden text for screen readers inside. Without
                it, that text makes the whole page longer. */}
            <div className="relative min-w-0 flex-1 overflow-y-auto rounded-xl border border-subtle bg-surface p-16 scroll-quiet tablet:p-20">
              <Tabs
                label="Review"
                fullWidth
                keepArrowKeys={false}
                tabs={[
                  { value: "overview", label: "Overview" },
                  { value: "moments", label: "Key moments" },
                  { value: "analysis", label: "Analysis" },
                ]}
                value={shown.tab}
                onChange={(tab) => dispatch({ type: "tab", tab })}
              >
                {review.phase !== "ready" ? (
                  <Waiting review={review} carryOn={carryOn} />
                ) : shown.tab === "overview" ? (
                  <OverviewPanel
                    game={game}
                    analysis={review.analysis}
                    stages={stages}
                    summary={summary}
                    // Not the late one, so that quick presses all count.
                    current={mode.kind === "game" ? ply : undefined}
                    onShow={(to) => dispatch({ type: "show", ply: to })}
                  />
                ) : shown.tab === "moments" ? (
                  <MomentsPanel
                    game={game}
                    moments={moments}
                    comments={comments}
                    // Not the late one, so that the cards glide as they open.
                    open={state.moment}
                    dispatch={dispatch}
                  />
                ) : (
                  <div className="flex flex-col gap-20">
                    <StageOnBoard stages={stages} ply={shown.ply} />
                    <AnalysisPanel
                      game={game}
                      analysis={review.analysis}
                      uciMoves={uciMoves}
                      comment={shownComment}
                      lines={linesOn(shown)}
                      verdict={shownPath && verdictOn(shownPath)}
                      lineComment={lineComment}
                      hint={hint}
                      state={shown}
                      orientation={orientation}
                      dispatch={dispatch}
                    />
                  </div>
                )}
              </Tabs>
            </div>
            <div className="relative hidden w-menu shrink-0 tablet:block tablet:moves-beside">
              <div className="absolute inset-0 rounded-xl border border-subtle bg-surface">
                <MovesGrid
                  white={playerName(game, "white")}
                  black={playerName(game, "black")}
                  moves={gridMoves}
                  ply={here}
                  startsAt={startsAt}
                  onSelect={goTo}
                  sideLines={sideLines}
                  onSelectSide={(index, step) =>
                    explore({ ...state.sideLines[index], step })
                  }
                  onRemoveSide={(index) =>
                    dispatch({
                      type: "removeSideLine",
                      line: state.sideLines[index],
                    })
                  }
                />
              </div>
            </div>
          </div>
        </div>
      }
    />
  );
}

const PROMOTION = { queen: "q", rook: "r", bishop: "b", knight: "n" } as const;
const NO_MOVES = new Map();

function playOn(fen: string, { from, to, promotion }: BoardMove): Played {
  const chess = new Chess(fen);
  const move = chess.move({
    from,
    to,
    promotion: promotion && PROMOTION[promotion],
  });
  return { uci: move.lan, san: move.san, fen: chess.fen(), from, to };
}

/** How the stage went that the move on the board belongs to. */
function StageOnBoard({ stages, ply }: { stages: StageOfGame[]; ply: number }) {
  const stage = stageAt(stages, ply);
  if (!stage) return null;
  return (
    <div key={stage.id} className="appear">
      <GameStageCard {...stage} />
    </div>
  );
}

function Graph({
  analysis,
  ...props
}: {
  analysis: GameAnalysis;
  ply: number;
  startsAt: { number: number; black: boolean };
  valueText: string;
  onSelect: (ply: number) => void;
}) {
  const chances = useMemo(
    () => analysis.positions.map(({ lines }) => lines[0].whiteWinChance),
    [analysis]
  );
  const moments = useMemo(() => momentsOf(analysis), [analysis]);
  return <GameGraph chances={chances} moments={moments} {...props} />;
}

function Waiting({
  review,
  carryOn,
}: {
  review: Extract<OpenedReview, { phase: "analysing" | "stopped" }>;
  carryOn: () => void;
}) {
  const { game, done, phase } = review;
  const total = moveNumber(game, game.moves.length).number;
  const at = Math.min(moveNumber(game, Math.max(done, 1)).number, total);
  const boards = game.moves.length + 1;
  const share = (done / boards) * 100;
  const bar = <ProgressBar value={share} label="Checking this game" />;

  if (phase === "stopped") {
    return (
      <div className="flex flex-col gap-20">
        <div className="flex flex-col gap-12">
          <Headline
            size="panel"
            first={`We got to move ${at} of ${total}.`}
            second="Then the engine stopped."
          />
          {bar}
        </div>
        <div className="flex flex-wrap gap-8">
          <Button variant="primary" label="Carry on" onClick={carryOn} />
          <Button
            variant="secondary"
            label="Back to Review games"
            href={routes.games}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-20" aria-busy>
      <div className="flex flex-col gap-12">
        <Headline
          size="panel"
          first={
            done < boards
              ? `Looking at move ${at} of ${total}.`
              : "Taking a longer look at the closest calls."
          }
        />
        {bar}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-80">
          <Skeleton shape="block" />
        </div>
      ))}
    </div>
  );
}

function menuFor(game: GameRecord): MenuEntry[] {
  const items: MenuEntry[] = [
    {
      label: "Copy moves as PGN",
      icon: "copy",
      onSelect: () =>
        void navigator.clipboard.writeText(game.pgn).then(
          () => showToast({ message: "PGN copied", tone: "success" }),
          () =>
            showToast({
              message: "Your browser didn’t allow copying",
              tone: "error",
            })
        ),
    },
  ];
  const { url } = game;
  if (url) {
    items.push({
      label: `Open on ${game.source === "lichess" ? "Lichess" : "Chess.com"}`,
      icon: "arrow-up-right",
      onSelect: () => window.open(url, "_blank", "noopener"),
    });
  }
  return items;
}
