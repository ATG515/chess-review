import { Chess, type Square } from "chess.js";
import { useRouter } from "next/router";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import { routes } from "@/config/routes";
import type { GameAnalysis, GameId, GameRecord } from "@/core";
import { replay } from "@/lib/engine/analyseGame";
import {
  Board,
  BoardControlBar,
  type BoardControlBarProps,
  BoardHeader,
  BoardLayout,
  type BoardMove,
  Button,
  EmptyState,
  EvalBar,
  GameGraph,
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
import { AnalysisPanel } from "./AnalysisPanel";
import { copyBoardImage } from "./boardImage";
import {
  clocksAt,
  isMistake,
  momentsOf,
  moveNumber,
  nearSide,
  nextKeyMoment,
  notable,
  otherSide,
  playerName,
  subtitleOf,
  titleOf,
} from "./describe";
import { OverviewPanel } from "./OverviewPanel";
import { reviewReducer, START } from "./reviewState";
import { type Review, useGameAnalysis, useMoveJudge } from "./useGameAnalysis";
import { useAnswer, useCommentary } from "./useCommentary";
import { boardFor } from "./boardFor";
import { useReviewKeys } from "./useReviewKeys";

/** How long each move of a line stays on the board while it plays. */
const LINE_PACE = 1500;

const QUALITY_NOTE = {
  brilliant: "Brilliant move",
  great: "Great move",
  best: "Best move",
  excellent: "Excellent move",
  good: "Good move",
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
  forced: "Only move",
  book: "Book move",
};

export function ReviewScreen({ id }: { id: GameId | undefined }) {
  const { review, carryOn } = useGameAnalysis(id);
  if (review.phase === "missing") {
    return (
      <EmptyState
        icon="search"
        title="We can’t find"
        accent="this game."
        body="It may belong to another account, or have been removed."
        action={{ label: "Back to my games", href: routes.games }}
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

  const [state, dispatch] = useReducer(reviewReducer, {
    ...START,
    // An analysed game opens on the move that mattered most.
    ply: analysis ? turningPoint(game, analysis) : 0,
  });
  const [orientation, setOrientation] = useState(near);
  const { ply, mode } = state;

  const { fens, uciMoves } = useMemo(() => replay(game), [game]);
  const toExplain = useMemo(
    () => analysis && { fens, uciMoves, userSide: game.userSide, analysis },
    [analysis, fens, uciMoves, game]
  );
  const { comments, ask } = useCommentary(
    toExplain,
    analysis ? turningPoint(game, analysis) : 0
  );
  const comment = comments[ply];
  const lineComment = useAnswer(
    ask,
    "line",
    mode.kind === "line" ? { ply, index: mode.index } : undefined
  );
  const hint = useAnswer(
    ask,
    "hint",
    mode.kind === "try" ? { ply } : undefined
  );
  const board = useMemo(
    () =>
      boardFor({
        game,
        analysis,
        comment,
        lineComment,
        state,
        fens,
        uciMoves,
      }),
    [game, analysis, comment, lineComment, state, fens, uciMoves]
  );
  const { position, score, whiteWinChance, ...onBoard } = board;

  // Goes there by itself once, if the player hasn't started looking around.
  const [wasReady, setWasReady] = useState(Boolean(analysis));
  if (analysis && !wasReady) {
    setWasReady(true);
    if (ply === 0)
      dispatch({ type: "goTo", ply: turningPoint(game, analysis) });
  }

  // The words may arrive a moment after the pieces, never the other way round.
  const shown = useDeferredValue(state);
  const shownComment = comments[shown.ply];

  const line = mode.kind === "line" ? comment?.lines[mode.index] : undefined;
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

  const { warmUp, judge } = useMoveJudge();
  const trying = mode.kind === "try";
  useEffect(() => {
    if (trying) void warmUp().catch(() => {});
  }, [trying, warmUp]);

  const tryMove = async ({ from, to, promotion }: BoardMove) => {
    const before = fens[ply - 1];
    const chess = new Chess(before);
    const move = chess.move({
      from,
      to,
      promotion: promotion && PROMOTION[promotion],
    });
    const tried = { uci: move.lan, san: move.san, fen: chess.fen(), from, to };
    dispatch({ type: "tried", tried });
    try {
      const { after, quality } = await judge(before, move.lan);
      const explanation = await ask("try", { ply, uci: move.lan, after });
      dispatch({
        type: "tried",
        tried: { ...tried, verdict: { explanation, quality, after } },
      });
    } catch {
      dispatch({ type: "tried", tried: { ...tried, failed: true } });
    }
  };

  const goTo = (next: number) => {
    if (next < 0 || next > game.moves.length) return;
    dispatch({ type: "goTo", ply: next });
  };
  const stepLine = (step: number) => {
    if (step < 0 || step >= lineLength) return;
    dispatch({ type: "lineStep", step });
  };
  // Leaving "Try" by stepping starts from the board that is showing.
  const here = trying ? ply - 1 : ply;
  const steps = line
    ? {
        atStart: mode.kind === "line" && mode.step === 0,
        atEnd: mode.kind === "line" && mode.step === lineLength - 1,
        onFirst: () => stepLine(0),
        onPrevious: () => mode.kind === "line" && stepLine(mode.step - 1),
        onNext: () => mode.kind === "line" && stepLine(mode.step + 1),
        onLast: () => stepLine(lineLength - 1),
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

  useReviewKeys({
    ArrowLeft: steps.onPrevious,
    ArrowRight: steps.onNext,
    Home: steps.onFirst,
    End: steps.onLast,
    f: flip,
    c: () => void copy(),
    Escape: () => {
      if (mode.kind !== "game") dispatch({ type: "backToGame" });
    },
  });

  const move = analysis?.moves[ply - 1];
  const canTry =
    isMistake(move?.quality) &&
    (game.userSide === null || move?.side === game.userSide);

  const barEnd = ((): Pick<BoardControlBarProps, "action" | "note"> => {
    if (review.phase === "analysing") return { note: { text: "Analysing" } };
    if (review.phase === "stopped") return { note: { text: "Stopped" } };
    if (mode.kind === "line") {
      return {
        action: {
          label: "Back to the game",
          onSelect: () => dispatch({ type: "backToGame" }),
        },
      };
    }
    if (mode.kind === "try") {
      if (!mode.tried) {
        return {
          action: {
            label: "Show the best move",
            onSelect: () => dispatch({ type: "openLine", index: 0 }),
          },
        };
      }
      const found = mode.tried.verdict?.explanation.found;
      if (found === undefined) return {};
      return {
        note: {
          text: found ? "You found it" : "Not the best yet",
          quality: onBoard.quality,
        },
      };
    }
    if (canTry) {
      return {
        action: {
          label: "Try the best move",
          onSelect: () => dispatch({ type: "try" }),
        },
      };
    }
    if (!move) return {};
    return {
      note: { text: QUALITY_NOTE[move.quality], quality: move.quality },
    };
  })();

  const legalMoves = useMemo(
    () =>
      mode.kind === "try" && !mode.tried
        ? legalMovesOf(fens[ply - 1])
        : undefined,
    [mode, fens, ply]
  );

  const clocks = clocksAt(game, here);
  const player = (side: typeof near) => {
    const seconds = clocks[side];
    return (
      <div className="hidden tablet:block">
        <PlayerRow
          name={playerName(game, side)}
          side={side}
          rating={game[side].rating}
          fen={fens[here]}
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

  return (
    <BoardLayout
      header={
        <BoardHeader
          title={titleOf(game)}
          subtitle={subtitleOf(game)}
          shortSubtitle={subtitleOf(game, true)}
          backLabel="Back to my games"
          onBack={() => void router.push(routes.games)}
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
          label={`Board, ${position}, ${orientation === "white" ? "White" : "Black"} at the bottom`}
          legalMoves={legalMoves}
          onMove={(tried) => void tryMove(tried)}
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
              {...barEnd}
            />
          </div>
          <div className="tablet:hidden">
            <MoveStrip moves={game.moves} ply={here} onSelect={goTo} />
          </div>
        </>
      }
      panel={
        <div className="flex flex-col gap-12 desktop:absolute desktop:inset-0">
          <div className="hidden rounded-xl border border-subtle bg-surface p-12 tablet:block">
            {analysis ? (
              <Graph
                analysis={analysis}
                ply={here}
                valueText={position}
                onSelect={goTo}
              />
            ) : (
              <div className="h-128">
                <Skeleton shape="block" />
              </div>
            )}
          </div>
          <div className="flex min-h-0 flex-1 gap-12">
            <div className="min-w-0 flex-1 overflow-y-auto rounded-xl border border-subtle bg-surface p-16 scroll-quiet tablet:p-20">
              <Tabs
                label="Review"
                fullWidth
                tabs={[
                  { value: "overview", label: "Overview" },
                  { value: "analysis", label: "Analysis" },
                ]}
                value={shown.tab}
                onChange={(tab) => dispatch({ type: "tab", tab })}
              >
                {review.phase !== "ready" ? (
                  <Waiting review={review} carryOn={carryOn} />
                ) : shown.tab === "overview" ? (
                  <OverviewPanel game={game} analysis={review.analysis} />
                ) : (
                  <AnalysisPanel
                    game={game}
                    analysis={review.analysis}
                    uciMoves={uciMoves}
                    comment={shownComment}
                    lineComment={lineComment}
                    hint={hint}
                    state={shown}
                    canTry={canTry}
                    dispatch={dispatch}
                  />
                )}
              </Tabs>
            </div>
            <div className="relative hidden w-menu shrink-0 tablet:block">
              <div className="absolute inset-0 rounded-xl border border-subtle bg-surface">
                <MovesGrid
                  white={playerName(game, "white")}
                  black={playerName(game, "black")}
                  moves={gridMoves}
                  ply={here}
                  onSelect={goTo}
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

function legalMovesOf(fen: string) {
  const moves = new Map<Square, Square[]>();
  for (const { from, to } of new Chess(fen).moves({ verbose: true })) {
    moves.set(from, [...(moves.get(from) ?? []), to]);
  }
  return moves;
}

/** The player's costliest move, or the end if nothing went wrong. */
function turningPoint(game: GameRecord, analysis: GameAnalysis): number {
  const costly = analysis.moves
    .filter(
      ({ side, quality }) =>
        isMistake(quality) && (game.userSide === null || side === game.userSide)
    )
    .sort(
      (a, b) =>
        b.winChanceBefore -
        b.winChanceAfter -
        (a.winChanceBefore - a.winChanceAfter)
    );
  return (
    costly[0]?.ply ?? nextKeyMoment(game, analysis, 0) ?? game.moves.length
  );
}

function Graph({
  analysis,
  ...props
}: {
  analysis: GameAnalysis;
  ply: number;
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
  const share = (done / (game.moves.length + 1)) * 100;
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
            label="Back to my games"
            href={routes.games}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-20" aria-busy>
      <div className="flex flex-col gap-12">
        <Headline size="panel" first={`Looking at move ${at} of ${total}.`} />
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
