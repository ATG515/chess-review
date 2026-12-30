import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import type { EndgameState } from "@/lib/endgames";
import { getLevel } from "@/lib/play";
import { progress as saved } from "@/lib/progress";
import {
  type BoardProps,
  Button,
  Dialog,
  ExplanationCard,
  type ExplanationCardProps,
} from "@/ui";
import { EndgameBoard } from "./EndgameBoard";
import { OpponentCard } from "./OpponentCard";
import { PanelCard } from "./PanelCard";
import {
  saveQuietly,
  testStorage,
  useEndgameSession,
  useHalfwayTest,
  useMoves,
  useShownBoard,
} from "./useEndgames";
import {
  describeEnd,
  findPunishment,
  GOAL_TAG,
  goalText,
  ownMoveNumber,
} from "./words";
import { type EndgamePageProps, WithEndgame } from "./WithEndgame";

export const TestScreen = () => (
  <WithEndgame>
    {(props) => <Testing key={props.position.id} {...props} />}
  </WithEndgame>
);

/** On its own: nothing on this screen says how the player is doing. */
function Testing({ position, type }: EndgamePageProps) {
  const { id, opponent } = position;
  const halfway = useHalfwayTest(id);
  const { session, state } = useEndgameSession({
    position,
    mode: "test",
    moves: halfway?.moves,
    onChange: (moves, isOver) => testStorage.save(id, isOver ? [] : moves),
    onEnd: ({ passed }) => saveQuietly(saved.saveTestedEndgame(id, passed)),
  });
  useEffect(() => saveQuietly(saved.startEndgame(id)), [id]);
  const [isResigning, setIsResigning] = useState(false);

  const { moves, phase, failed, end, verdicts, readings } = state;
  // A failed test ends on the board where it went wrong.
  const slip =
    end && !end.passed && typeof state.slip === "number"
      ? state.slip
      : undefined;
  const shown = useShownBoard(position, moves, slip);
  const { isLatest, fen, ply } = shown;
  const { legalMoves, onMove } = useMoves(
    fen,
    isLatest && phase === "player",
    (uci) => session.play(uci)
  );

  const marks = ((): Pick<BoardProps, "arrows" | "rings" | "quality"> => {
    if (!slip || ply !== slip) return {};
    const verdict = verdicts[slip];
    const reply = findPunishment(
      moves[slip - 1],
      verdict?.kind === "mistake" ? verdict.note : undefined,
      readings
    );
    return {
      quality: "mistake",
      arrows: reply && [{ from: reply.from, to: reply.to, kind: "threat" }],
      rings: reply?.captured ? [{ square: reply.to, kind: "danger" }] : [],
    };
  })();

  const startAgain = () => session.startAgain();
  const resign = {
    label: "Resign",
    onSelect: () => setIsResigning(true),
    quiet: true,
  };
  const { name: level, rating } = getLevel(opponent.level);
  return (
    <EndgameBoard
      position={position}
      subtitle={`Test, against ${level} ${rating}`}
      shown={shown}
      moves={moves}
      board={{ legalMoves, onMove, ...marks }}
      actions={
        end || !moves.length
          ? undefined
          : [
              {
                label: "Start again",
                short: "Restart",
                onSelect: startAgain,
                quiet: true,
              },
              resign,
            ]
      }
      phoneActions={end || !moves.length ? undefined : [resign]}
      footer={
        !end &&
        moves.length > 0 && (
          <span className="flex justify-center tablet:hidden">
            <Button
              label="Start again"
              variant="ghost"
              leadingIcon="refresh"
              onClick={startAgain}
            />
          </span>
        )
      }
    >
      <ExplanationCard steady {...cardOf(position, state)}>
        {failed && (
          <span className="flex">
            <Button
              label="Try again"
              variant="primary"
              onClick={() => session.retry()}
            />
          </span>
        )}
      </ExplanationCard>
      {end ? (
        <AfterTest
          position={position}
          type={type}
          passed={end.passed}
          slip={slip}
          movesBefore={moves.slice(0, (slip ?? 1) - 1).map(({ lan }) => lan)}
          onTestAgain={startAgain}
        />
      ) : (
        <OpponentCard opponent={opponent} brief />
      )}
      <Dialog
        open={isResigning}
        onClose={() => setIsResigning(false)}
        title="Resign this test?"
        body="It counts as not passed. You can try again as often as you like."
        type="destructive"
        confirm={{
          label: "Resign",
          onSelect: () => {
            setIsResigning(false);
            session.resign();
          },
        }}
        cancelLabel="Keep playing"
      />
    </EndgameBoard>
  );
}

function cardOf(
  position: EndgamePageProps["position"],
  { phase, failed, end, moves, slip }: EndgameState
): ExplanationCardProps {
  const { goal } = position;
  if (failed) {
    return {
      label: "Something went wrong",
      first: "The computer",
      second: "didn’t answer.",
      text: "Your moves are safe.",
      tone: "danger",
    };
  }
  if (!end) {
    return {
      label: phase === "player" ? "Your move" : "The computer’s move",
      tag: { label: GOAL_TAG[goal], tone: "lime" },
      first: goal === "win" ? "Win this" : "Hold this",
      second: "on your own.",
      text: goalText(position),
    };
  }
  const slippedOn = typeof slip === "number" ? ownMoveNumber(slip) : undefined;
  const words = describeEnd(end, position, ownMoveNumber(moves.length));
  const it = goal === "win" ? "The win" : "The draw";
  if (end.passed) {
    return {
      tag: { label: "Passed", tone: "green", icon: "check" },
      ...words,
      text: slippedOn
        ? `${words.text} ${it} slipped on move ${slippedOn}, but you got another chance.`
        : words.text,
    };
  }
  return {
    tag: { label: "Not passed yet", tone: "amber" },
    tone: "danger",
    ...(slippedOn
      ? {
          first: `${it} slipped`,
          second: `on move ${slippedOn}.`,
          text:
            end.how === "resigned"
              ? "The arrow shows how the computer could answer."
              : `${words.first} ${words.second}`,
        }
      : words),
  };
}

function AfterTest({
  position: { id },
  type,
  passed,
  slip,
  movesBefore,
  onTestAgain,
}: Pick<EndgamePageProps, "position" | "type"> & {
  passed: boolean;
  slip?: number;
  /** The way to the board where it slipped. */
  movesBefore: string[];
  onTestAgain: () => void;
}) {
  const again = <Button label="Test again" onClick={onTestAgain} />;
  if (!passed) {
    return (
      <PanelCard
        title={
          slip ? `Go back to move ${ownMoveNumber(slip)}?` : "Have another go?"
        }
        text={
          slip
            ? "Learn starts again just before the slip and explains each move."
            : "Learn explains each move, good or bad."
        }
      >
        <Button
          label={slip ? "Learn it from here" : "Learn it"}
          variant="primary"
          trailingIcon="arrow-right"
          href={routes.learnEndgame(id, movesBefore)}
        />
        {again}
      </PanelCard>
    );
  }
  const { name, positions } = type;
  const next = positions[positions.findIndex((one) => one.id === id) + 1];
  return next ? (
    <PanelCard title={`Next: ${next.name}`}>
      <Button
        label="Open it"
        variant="primary"
        trailingIcon="arrow-right"
        href={routes.endgame(next.id)}
      />
      <Button label={`Back to ${name}`} href={routes.endgameType(type.id)} />
    </PanelCard>
  ) : (
    <PanelCard
      title={`That was the last of ${name}`}
      text="Pick another type, or play this one again."
    >
      <Button
        label="See every type"
        variant="primary"
        trailingIcon="arrow-right"
        href={routes.endgames}
      />
      {again}
    </PanelCard>
  );
}
