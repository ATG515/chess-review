import { type Dispatch, memo } from "react";
import type { GameAnalysis, GameRecord, Side } from "@/core";
import {
  AnswerNote,
  Button,
  ClassificationBadge,
  Headline,
  LineExplorer,
} from "@/ui";
import {
  isMistake,
  moveLabel,
  moveNumber,
  nearSide,
  splitHeadline,
} from "./describe";
import {
  boardOfGame,
  type Path,
  pathOf,
  type ReviewAction,
  type ReviewState,
  type Tried,
} from "./reviewState";
import type { LineComment, LineOnBoard, MoveComment } from "./commentary";
import type { OwnVerdict } from "./useOwnMoves";
import type { Explanation } from "@/lib/explain";

export interface AnalysisPanelProps {
  game: GameRecord;
  analysis: GameAnalysis;
  uciMoves: string[];
  /** The words. Each is missing for the moment it takes to write it. */
  comment?: MoveComment;
  /** The lines from the board that is showing. */
  lines?: LineOnBoard[];
  /** About your own move on the board. */
  verdict?: OwnVerdict;
  lineComment?: LineComment;
  hint?: Explanation;
  state: ReviewState;
  canTry: boolean;
  /** They have found the best move before, or asked to see it. */
  isPractised: boolean;
  onShowBest: () => void;
  orientation: Side;
  dispatch: Dispatch<ReviewAction>;
}

export const AnalysisPanel = memo(function AnalysisPanel(
  props: AnalysisPanelProps
) {
  const { game, analysis, comment, hint, state, canTry, dispatch } = props;
  const { ply, mode } = state;
  const path = pathOf(mode);
  if (path) return <OwnMoves {...props} path={path} />;
  if (ply === 0) {
    return (
      <div className="flex flex-col gap-20">
        <Headline
          size="panel"
          first="This is where it starts."
          second="Step forward to begin."
        />
        <TopLines {...props} />
      </div>
    );
  }

  const { quality, side } = analysis.moves[ply - 1];
  const san = game.moves[ply - 1];

  if (mode.kind === "try") {
    // Once the move is found there is nothing left to do but go back.
    const isFound = mode.tried?.verdict?.explanation.found;
    const backButton = (
      <Button
        variant={isFound ? "primary" : "ghost"}
        label="Back to the game"
        onClick={() => dispatch({ type: "backToGame" })}
      />
    );
    if (mode.tried?.verdict || mode.tried?.failed) {
      return (
        <TriedMove {...props} tried={mode.tried}>
          {backButton}
        </TriedMove>
      );
    }
    return (
      <div className="flex flex-col gap-20">
        <Headline
          size="panel"
          first={`You played ${san}.`}
          second={
            isMistake(quality) ? "What is better?" : "What is even better?"
          }
        />
        {mode.tried ? (
          <AnswerNote
            title={mode.tried.san}
            body="Looking at your move."
            state="hint"
          />
        ) : (
          <AnswerNote title="Hint" body={hint?.text ?? ""} />
        )}
        <div className="flex flex-wrap gap-8">
          <span className="tablet:hidden">
            <Button
              variant="primary"
              label="Show the best move"
              onClick={props.onShowBest}
            />
          </span>
          {backButton}
        </div>
      </div>
    );
  }

  const inLine = mode.kind === "line";
  const who =
    game.userSide === null
      ? side === "white"
        ? "White"
        : "Black"
      : side === game.userSide
        ? "You"
        : game[side].name;
  return (
    <div className="flex flex-col gap-20">
      {inLine ? (
        <div className="flex min-w-0 items-center gap-8">
          <ClassificationBadge quality={quality} size="chip" />
          <span className="truncate type-body-m text-secondary">
            {who} played {san}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-12">
          <ClassificationBadge quality={quality} size="chip" />
          <Headline
            key={ply}
            size="panel"
            {...splitHeadline(comment?.headline?.text ?? "")}
          />
          <Detail text={comment?.detail} />
          <Detail text={comment?.better} />
        </div>
      )}
      {canTry && !inLine && (
        <span className="tablet:hidden">
          <Button
            variant={props.isPractised ? "secondary" : "primary"}
            size="large"
            fullWidth
            label={props.isPractised ? "Practise again" : "Try the best move"}
            onClick={() => dispatch({ type: "try" })}
          />
        </span>
      )}
      <TopLines {...props} />
      {mode.kind === "line" && mode.base < ply && (
        // The best move that was asked for. Wider screens have it by the board.
        <span className="tablet:hidden">
          <Button
            variant="primary"
            size="large"
            fullWidth
            label="Back to the game"
            onClick={() => dispatch({ type: "backToGame" })}
          />
        </span>
      )}
    </div>
  );
});

/** Comes in after the headline, or not at all. */
function Detail({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="type-body-m text-secondary appear">{text}</p>;
}

/** What the engine thinks of a move you played on the board yourself. */
function OwnMoves({
  path,
  ...props
}: AnalysisPanelProps & {
  path: Path;
}) {
  const { game, verdict, state, dispatch } = props;
  const { moves, step, base } = path;
  const { san } = moves[step - 1];
  const inLine = state.mode.kind === "line";
  const judged = verdict !== "failed" ? verdict : undefined;
  return (
    <div className="flex flex-col gap-20">
      <div role="status" className="flex flex-col gap-12">
        <div className="flex min-w-0 items-center gap-8">
          {judged && (
            <ClassificationBadge quality={judged.quality} size="chip" />
          )}
          <span className="truncate type-body-m text-secondary">
            You tried {moveLabel(game, base + step, san)}
          </span>
        </div>
        {!inLine && (
          <Headline
            key={`${step}-${san}-${Boolean(verdict)}`}
            size="panel"
            {...(verdict === "failed"
              ? {
                  first: "The engine stopped",
                  second: "before it could answer.",
                }
              : judged
                ? splitHeadline(judged.comment.headline?.text ?? "")
                : { first: "Looking at your move." })}
          />
        )}
      </div>
      <TopLines {...props} />
      <span className="tablet:hidden">
        <Button
          variant="secondary"
          fullWidth
          label="Back to the game"
          onClick={() => dispatch({ type: "backToGame" })}
        />
      </span>
    </div>
  );
}

/** Where to go from the board that is showing, for whoever moves next. */
function TopLines({
  game,
  analysis,
  uciMoves,
  lines,
  lineComment,
  state,
  orientation,
  dispatch,
}: AnalysisPanelProps) {
  if (!lines?.length) return null;
  const { mode } = state;
  const path = pathOf(mode);
  const base = boardOfGame(state);
  // Own moves have left the game, so nothing was played after them.
  const played = path ? undefined : uciMoves[base];
  const next = moveNumber(game, base + (path?.step ?? 0) + 1);
  const side = next.black ? "black" : "white";
  const player =
    side === game.userSide ? "you" : game.userSide === null ? "" : "they";
  const only = !path && analysis.moves[base]?.quality === "forced";
  const perspective = nearSide(game);
  const start = path ? path.moves[path.step - 1].fen : base;

  const playedBy =
    player === "you"
      ? "You played this next"
      : player
        ? "They played this next"
        : "Played next";
  const toneOf = ({ whiteWinChance }: LineOnBoard) => {
    const chance =
      perspective === "white" ? whiteWinChance : 100 - whiteWinChance;
    return chance >= 55 ? "good" : chance <= 45 ? "bad" : "even";
  };

  return (
    <section className="flex flex-col gap-8">
      {!only && lines.length > 1 && (
        <h3 className="type-title-m text-primary">
          Top {lines.length} lines for{" "}
          {player === "you" ? "you" : next.black ? "Black" : "White"}
        </h3>
      )}
      {lines.map((line, index) => {
        const open = mode.kind === "line" && mode.index === index;
        const step = open ? mode.step : 0;
        return (
          <LineExplorer
            key={`${start}-${index}`}
            score={line}
            tone={toneOf(line)}
            played={line.moves[0] === played ? playedBy : undefined}
            moves={line.sans}
            boards={line.boards}
            orientation={orientation}
            startsAt={next}
            open={open}
            onToggle={() =>
              dispatch(
                open
                  ? { type: "closeLine" }
                  : { type: "openLine", index, base, path }
              )
            }
            idea={line.idea}
            step={step}
            stepNote={open ? lineComment?.notes[step] : undefined}
            onStep={(next) =>
              dispatch(
                open
                  ? { type: "lineStep", step: next }
                  : { type: "openLine", index, base, path, step: next }
              )
            }
            playing={open && mode.playing}
            onPlay={() =>
              dispatch({ type: "playPause", length: line.sans.length })
            }
          />
        );
      })}
    </section>
  );
}

function TriedMove({
  tried,
  children,
  ...props
}: AnalysisPanelProps & { tried: Tried; children: React.ReactNode }) {
  const { dispatch } = props;
  const { verdict } = tried;
  if (!verdict) {
    return (
      <div className="flex flex-col gap-20">
        <Headline
          size="panel"
          first="The engine stopped"
          second="before it could answer."
        />
        <div className="flex flex-wrap gap-8">
          <Button
            variant="primary"
            label="Try again"
            onClick={() => dispatch({ type: "try" })}
          />
          {children}
        </div>
      </div>
    );
  }

  const { explanation, quality } = verdict;
  return (
    <div className="flex flex-col gap-20">
      <div role="status" className="flex flex-col gap-12">
        <ClassificationBadge
          // As good as the best move counts as finding it.
          quality={explanation.found ? "best" : quality}
          size="chip"
        />
        {explanation.found ? (
          <Headline
            size="panel"
            first="You found it."
            second={explanation.text}
          />
        ) : (
          <Headline size="panel" {...splitHeadline(explanation.text)} />
        )}
      </div>
      {explanation.found && <TopLines {...props} />}
      <div className="flex flex-wrap gap-8">
        {!explanation.found && (
          <Button
            variant="primary"
            label="Try again"
            onClick={() => dispatch({ type: "try" })}
          />
        )}
        {children}
      </div>
    </div>
  );
}
