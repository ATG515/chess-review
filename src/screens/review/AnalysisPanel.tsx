import { type Dispatch, memo } from "react";
import type { GameAnalysis, GameRecord } from "@/core";
import {
  AnswerNote,
  Button,
  ClassificationBadge,
  Headline,
  LineExplorer,
} from "@/ui";
import {
  isMistake,
  moveNumber,
  nearSide,
  nextKeyMoment,
  splitHeadline,
} from "./describe";
import type { ReviewAction, ReviewState, Tried } from "./reviewState";
import type { LineComment, MoveComment } from "./commentary";
import type { Explanation } from "@/lib/explain";

const RANKS = ["Best line", "Second line", "Third line"];

export interface AnalysisPanelProps {
  game: GameRecord;
  analysis: GameAnalysis;
  uciMoves: string[];
  /** The words. Each is missing for the moment it takes to write it. */
  comment?: MoveComment;
  lineComment?: LineComment;
  hint?: Explanation;
  state: ReviewState;
  canTry: boolean;
  dispatch: Dispatch<ReviewAction>;
}

export const AnalysisPanel = memo(function AnalysisPanel(
  props: AnalysisPanelProps
) {
  const { game, analysis, comment, hint, state, canTry, dispatch } = props;
  const { ply, mode } = state;
  if (ply === 0) {
    return (
      <Headline
        size="panel"
        first="This is where it starts."
        second="Step forward to begin."
      />
    );
  }

  const { quality, side } = analysis.moves[ply - 1];
  const san = game.moves[ply - 1];

  if (mode.kind === "try") {
    const backButton = (
      <Button
        variant="ghost"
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
          second="What is better?"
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
              onClick={() => dispatch({ type: "openLine", index: 0 })}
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
            {...splitHeadline(comment?.headline.text ?? "")}
          />
        </div>
      )}
      {canTry && !inLine && (
        <span className="tablet:hidden">
          <Button
            variant="primary"
            size="large"
            fullWidth
            label="Try the best move"
            onClick={() => dispatch({ type: "try" })}
          />
        </span>
      )}
      <TopLines {...props} />
    </div>
  );
});

function TopLines({
  game,
  analysis,
  uciMoves,
  comment,
  lineComment,
  state: { ply, mode },
  dispatch,
}: AnalysisPanelProps) {
  const lines = comment?.lines;
  if (!lines?.length) return null;
  const played = uciMoves[ply - 1];
  const side = moveNumber(game, ply).black ? "black" : "white";
  const player =
    side === game.userSide ? "you" : game.userSide === null ? "" : "they";
  const only = analysis.moves[ply - 1].quality === "forced";
  const perspective = nearSide(game);

  const rankOf = (index: number, first: string) => {
    if (first !== played) return RANKS[index];
    if (only) return player === "you" ? "You played this" : "Played";
    return `${RANKS[index]}, ${player ? `${player} played this` : "played"}`;
  };

  return (
    <section className="flex flex-col gap-8">
      {!only && lines.length > 1 && (
        <h3 className="type-title-m text-primary">Top {lines.length} lines</h3>
      )}
      {lines.map((line, index) => {
        const open = mode.kind === "line" && mode.index === index;
        const step = open ? mode.step : 0;
        return (
          <LineExplorer
            key={`${ply}-${index}`}
            rank={rankOf(index, line.moves[0])}
            score={line}
            winChance={
              perspective === "white"
                ? line.whiteWinChance
                : 100 - line.whiteWinChance
            }
            moves={line.sans}
            startsAt={moveNumber(game, ply)}
            open={open}
            onToggle={() =>
              dispatch(
                open ? { type: "backToGame" } : { type: "openLine", index }
              )
            }
            idea={open ? lineComment?.idea.text : undefined}
            step={step}
            stepNote={open ? lineComment?.notes[step] : undefined}
            onStep={(next) => dispatch({ type: "lineStep", step: next })}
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
  const { game, analysis, state, dispatch } = props;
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
  const next = nextKeyMoment(game, analysis, state.ply);
  return (
    <div className="flex flex-col gap-20">
      <div role="status" className="flex flex-col gap-12">
        <ClassificationBadge
          // As good as the best move counts as finding it.
          quality={
            explanation.found
              ? "best"
              : isMistake(quality)
                ? quality
                : "inaccuracy"
          }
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
        {explanation.found && next && (
          <Button
            variant="primary"
            label="Next key moment"
            onClick={() => dispatch({ type: "goTo", ply: next })}
          />
        )}
        {children}
      </div>
    </div>
  );
}
