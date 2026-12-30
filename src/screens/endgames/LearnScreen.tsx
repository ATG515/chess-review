import { useEffect } from "react";
import { routes } from "@/config/routes";
import type { EndgamePosition } from "@/lib/endgames";
import { getLevel } from "@/lib/play";
import { progress as saved } from "@/lib/progress";
import {
  type BoardProps,
  Button,
  ExplanationCard,
  type ExplanationCardProps,
} from "@/ui";
import { EndgameBoard, type EndgameBoardProps } from "./EndgameBoard";
import { evaluationAt } from "./evaluation";
import { PanelCard } from "./PanelCard";
import {
  saveQuietly,
  useEndgameSession,
  useMoves,
  useMovesInAddress,
  useShownBoard,
} from "./useEndgames";
import {
  describeEnd,
  describeMove,
  findHelp,
  findPunishment,
  GOAL_TAG,
  labelOf,
  nameOf,
} from "./words";
import { type EndgamePageProps, WithEndgame } from "./WithEndgame";

export function LearnScreen() {
  const moves = useMovesInAddress();
  return (
    <WithEndgame>
      {(props) => (
        <Learning
          key={`${props.position.id} ${moves.join(" ")}`}
          {...props}
          from={moves}
        />
      )}
    </WithEndgame>
  );
}

function Learning({
  position,
  type,
  from,
}: EndgamePageProps & { from: string[] }) {
  const { id, goal, side } = position;
  const { session, state } = useEndgameSession({
    position,
    mode: "learn",
    moves: from,
    onEnd: ({ passed }) => {
      if (passed) saveQuietly(saved.saveLearntEndgame(id));
    },
  });
  useEffect(() => saveQuietly(saved.startEndgame(id)), [id]);

  const { moves, phase, verdicts, readings, failed, end } = state;
  const shown = useShownBoard(position, moves);
  const { ply, isLatest, fen } = shown;
  const isOwnTurn = ply % 2 === 0;
  const isStopped = phase === "stopped";
  // An earlier board can be played from too, which takes the later moves back.
  const { legalMoves, onMove } = useMoves(
    fen,
    isOwnTurn && (!isLatest || phase === "player"),
    (uci) => {
      if (!isLatest) session.goBackTo(ply);
      session.play(uci);
    }
  );

  // The latest of the player's moves on this board that has been judged. The
  // words stay while the computer answers.
  const about = Array.from({ length: ply }, (_, index) => ply - index).find(
    (one) => verdicts[one]
  );
  const verdict = about ? verdicts[about] : undefined;
  const move = about ? moves[about - 1] : undefined;
  const isMistake = verdict?.kind === "mistake" && about === ply;
  const help =
    isLatest && state.help
      ? findHelp(position, fen, readings, shown.fens)
      : undefined;
  const isOver = !!end && isLatest;
  const waits = failed && isLatest;

  const card = ((): ExplanationCardProps => {
    if (waits) {
      return {
        label: "Something went wrong",
        first: "The computer",
        second: "didn’t answer.",
        text: "Your moves are safe.",
        tone: "danger",
      };
    }
    if (isOver) {
      const words = describeEnd(end, position, Math.ceil(moves.length / 2));
      return end.passed
        ? {
            move: lastMove(position, moves),
            tag: { label: "Learnt", tone: "green", icon: "check" },
            first: goal === "win" ? "You won it," : "You held it,",
            second: "move by move.",
            text: words.text,
          }
        : {
            move: lastMove(position, moves),
            tag: { label: "Not there yet", tone: "amber" },
            tone: "danger",
            ...words,
          };
    }
    if (isLatest && state.help) {
      if (!help) {
        return {
          label: "Your move",
          first: "Looking for",
          second: "the best move.",
        };
      }
      return state.help === "hint"
        ? {
            label: "Your move",
            tag: { label: "Hint", icon: "idea" },
            ...help.hint,
          }
        : {
            label: "The best move",
            tag: { label: labelOf(side, ply + 1, help.move.san), tone: "lime" },
            ...help.best,
          };
    }
    if (!about || !verdict || !move) {
      return {
        label: `${nameOf(side)} to move`,
        tag: { label: GOAL_TAG[goal], tone: "lime" },
        ...position.idea,
      };
    }
    return {
      move: { label: labelOf(side, about, move.san), side },
      tag: {
        good: { label: "Good move", tone: "green", icon: "check" } as const,
        detour: { label: "Still winning", tone: "blue" } as const,
        mistake: { label: "Mistake", tone: "amber" } as const,
      }[verdict.kind],
      tone: verdict.kind === "mistake" ? "danger" : "accent",
      ...describeMove(move, verdict, goal, readings),
    };
  })();

  const marks = ((): Pick<BoardProps, "arrows" | "rings" | "quality"> => {
    if (help && !waits) {
      const { from, to } = help.move;
      return state.help === "hint"
        ? { rings: [{ square: from, kind: "hint" }] }
        : { arrows: [{ from, to, kind: "best" }] };
    }
    if (!isMistake || !move) return {};
    const reply = findPunishment(move, verdict.note, readings);
    return {
      quality: "mistake",
      arrows: reply && [{ from: reply.from, to: reply.to, kind: "threat" }],
      rings: reply?.captured ? [{ square: reply.to, kind: "danger" }] : [],
    };
  })();

  const takeBack = () => session.goBackTo(moves.length - 1);
  const showBest = () => session.help("best");
  type Actions = EndgameBoardProps["actions"];
  const actions = ((): { wide?: Actions; narrow?: Actions } => {
    if (waits || isOver) return {};
    if (!isLatest) {
      if (!isOwnTurn) return {};
      const back = [
        {
          label: "Play from here",
          short: "Play here",
          onSelect: () => session.goBackTo(ply),
          quiet: true,
        },
      ];
      return { wide: back, narrow: back };
    }
    // On a computer, the buttons are in the card beside the board.
    if (isStopped) {
      return { narrow: [{ label: "Take it back", onSelect: takeBack }] };
    }
    if (phase !== "player" || state.help === "best") return {};
    const ask = [
      state.help
        ? {
            label: "Show the best move",
            short: "Best move",
            onSelect: showBest,
            quiet: true,
          }
        : {
            label: "Give me a hint",
            short: "Hint",
            icon: "idea" as const,
            onSelect: () => session.help("hint"),
            quiet: true,
          },
    ];
    return { wide: ask, narrow: ask };
  })();

  const { name: level, rating } = getLevel("unbeatable");
  return (
    <EndgameBoard
      position={position}
      subtitle={`Learn, against ${level} ${rating}`}
      shown={shown}
      moves={moves}
      board={{ legalMoves, onMove, ...marks }}
      evaluation={evaluationAt(shown.fens, readings)}
      actions={actions.wide}
      phoneActions={actions.narrow}
      onStartAgain={moves.length ? () => session.startAgain() : undefined}
    >
      <ExplanationCard steady {...card}>
        {waits && (
          <span className="flex">
            <Button
              label="Try again"
              variant="primary"
              onClick={() => session.retry()}
            />
          </span>
        )}
      </ExplanationCard>
      {isOver ? (
        <AfterLearning
          position={position}
          type={type}
          passed={end.passed}
          onTakeBack={() =>
            session.goBackTo(moves.length - (moves.length % 2 || 2))
          }
          onStartAgain={() => session.startAgain()}
        />
      ) : isStopped && isLatest && !waits ? (
        <>
          <div className="hidden tablet:block">
            <PanelCard
              title="Your turn again"
              text="Take the move back and try another one."
            >
              <Button
                label="Take it back"
                variant="primary"
                onClick={takeBack}
              />
              <Button label="Show the best move" onClick={showBest} />
            </PanelCard>
          </div>
          <div className="tablet:hidden">
            <PanelCard title="Not sure what to play?">
              <Button label="Show the best move" fullWidth onClick={showBest} />
            </PanelCard>
          </div>
        </>
      ) : (
        !waits && <Method {...position} />
      )}
    </EndgameBoard>
  );
}

const lastMove = (
  { side }: EndgamePosition,
  moves: { san: string; color: "w" | "b" }[]
): ExplanationCardProps["move"] => {
  const last = moves.at(-1);
  return (
    last && {
      label: labelOf(side, moves.length, last.san),
      side: last.color === "w" ? "white" : "black",
    }
  );
};

function Method({
  steps,
  goal,
  line,
}: Pick<EndgamePosition, "steps" | "goal" | "line">) {
  const texts = steps.map(({ text }) => text);
  // A line can stop before checkmate, but the game doesn't.
  if (goal === "win" && !line.at(-1)?.endsWith("#")) {
    texts.push("Give checkmate");
  }
  return (
    <section className="flex shrink-0 flex-col gap-12 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
      <h2 className="type-title-l text-primary">The method</h2>
      <ol className="flex flex-col gap-8">
        {texts.map((text, index) => (
          <li key={text} className="flex gap-12 type-body-l">
            <span className="w-12 shrink-0 text-secondary">{index + 1}</span>
            <span className="text-primary">{text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function AfterLearning({
  position: { id },
  type,
  passed,
  onTakeBack,
  onStartAgain,
}: Pick<EndgamePageProps, "position" | "type"> & {
  passed: boolean;
  onTakeBack: () => void;
  onStartAgain: () => void;
}) {
  if (!passed) {
    return (
      <PanelCard
        title="Your turn again"
        text="Go back a move, or start from the first one."
      >
        <Button label="Take it back" variant="primary" onClick={onTakeBack} />
        <Button label="Start again" onClick={onStartAgain} />
      </PanelCard>
    );
  }
  const { positions } = type;
  const next = positions[positions.findIndex((one) => one.id === id) + 1];
  return (
    <PanelCard
      title="Can you do it without help?"
      text="The same position, but nothing is explained and no move can be taken back."
    >
      <Button
        label="Test yourself"
        variant="primary"
        trailingIcon="arrow-right"
        href={routes.testEndgame(id)}
      />
      {next ? (
        <Button label="Next puzzle" href={routes.endgame(next.id)} />
      ) : (
        <Button label="Back" href={routes.endgameType(type.id)} />
      )}
    </PanelCard>
  );
}
