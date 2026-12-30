import { useState } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import {
  Board,
  BoardHeader,
  BoardLayout,
  Button,
  type ButtonProps,
  EndgameDifficultyTag,
  ExplanationCard,
  Icon,
  type IconName,
  Tag,
} from "@/ui";
import { OpponentCard } from "./OpponentCard";
import { statusOf, testStorage, useHalfwayTest } from "./useEndgames";
import {
  boardAfter,
  DIFFICULTY,
  GOAL_TAG,
  goalText,
  invite,
  nameOf,
  ownMoveNumber,
} from "./words";
import { type EndgamePageProps, WithEndgame } from "./WithEndgame";

export const EndgameScreen = () => (
  <WithEndgame>
    {(props) => <Endgame key={props.position.id} {...props} />}
  </WithEndgame>
);

/** What to reach, and the two ways to go at it. */
function Endgame({ position, type, known }: EndgamePageProps) {
  const router = useRouter();
  const { id, name, fen, goal, difficulty, side, opponent } = position;
  const saved = useHalfwayTest(id);
  const [halfway, setHalfway] = useState(saved);
  const status = statusOf(known, id);
  const isLearnt = known.some(
    ({ endgame, learntAt }) => endgame === id && learntAt
  );
  const learn: ButtonProps = {
    label: isLearnt ? "Learn it again" : "Learn it",
    variant: isLearnt || halfway ? "secondary" : "primary",
    trailingIcon: isLearnt || halfway ? undefined : "arrow-right",
    href: routes.learnEndgame(id),
  };
  const test: ButtonProps = {
    label: halfway
      ? "Carry on"
      : status === "passed"
        ? "Test yourself again"
        : "Test yourself",
    variant: isLearnt || halfway ? "primary" : "secondary",
    trailingIcon: isLearnt || halfway ? "arrow-right" : undefined,
    href: routes.testEndgame(id),
  };

  return (
    <BoardLayout
      header={
        <BoardHeader
          title={name}
          subtitle={type.name}
          backLabel={`Back to ${type.name}`}
          onBack={() => void router.push(routes.endgameType(type.id))}
          actions={<EndgameDifficultyTag difficulty={DIFFICULTY[difficulty]} />}
        />
      }
      board={
        <Board
          fen={halfway ? boardAfter(fen, halfway.moves) : fen}
          orientation={side}
          label={`${name}, ${nameOf(side)} at the bottom`}
        />
      }
      panel={
        <div className="flex flex-col gap-16 desktop:h-full">
          {/* The cards start where the board does. */}
          <div className="mb-12 hidden h-44 desktop:block" />
          <ExplanationCard
            label={`You play ${nameOf(side)}`}
            tag={{ label: GOAL_TAG[goal], tone: "lime" }}
            {...invite(position)}
            text={goalText(position)}
          />
          {/* Beside each other, and down to the end of the board. */}
          <div className="grid gap-16 tablet:grid-cols-2 desktop:flex-1">
            <Way
              icon="learn"
              title="Learn"
              text="Every move is explained, good or bad. You can take moves back and ask for hints."
              done={isLearnt ? "Learnt" : undefined}
              buttons={[learn]}
            />
            <Way
              icon="target"
              title="Test"
              text={
                halfway
                  ? `You left this test on move ${ownMoveNumber(halfway.moves.length + 1)}.`
                  : "No help and no moves back. Reach the goal to pass."
              }
              done={status === "passed" ? "Passed" : undefined}
              buttons={[
                test,
                ...(halfway
                  ? [
                      {
                        label: "Start again",
                        variant: "secondary" as const,
                        onClick: () => {
                          testStorage.save(id, []);
                          setHalfway(undefined);
                        },
                      },
                    ]
                  : []),
              ]}
            />
          </div>
          <OpponentCard opponent={opponent} />
        </div>
      }
    />
  );
}

function Way({
  icon,
  title,
  text,
  done,
  buttons,
}: {
  icon: IconName;
  title: string;
  text: string;
  done?: "Learnt" | "Passed";
  buttons: ButtonProps[];
}) {
  return (
    <section className="flex flex-col justify-between gap-16 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-8">
          <Icon name={icon} />
          <h2 className="type-title-l text-primary">{title}</h2>
          {done && (
            <span className="ml-auto flex">
              {done === "Passed" ? (
                <Tag label={done} tone="green" icon="check" />
              ) : (
                <Tag label={done} tone="lime" />
              )}
            </span>
          )}
        </div>
        <p className="type-body-l text-secondary">{text}</p>
      </div>
      <div className="flex flex-col gap-8">
        {buttons.map((button) => (
          <Button key={button.label} {...button} fullWidth />
        ))}
      </div>
    </section>
  );
}
