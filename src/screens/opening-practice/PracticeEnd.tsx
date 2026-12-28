import { useState } from "react";
import { useRouter } from "next/router";
import {
  Board,
  BoardControlBar,
  BoardLayout,
  Button,
  Icon,
  IconButton,
  SideDot,
} from "@/ui";
import { useFrame } from "../frame";
import { describeEnd, describeResults } from "./describe";
import { movesBefore, nameMove, sideOf } from "./lines";
import { Explanation, type OpeningPracticeProps } from "./OpeningPractice";
import type { LineResult } from "./practice";
import { boardAt } from "./useOpeningPractice";

/** Which lines were remembered. Now they can be named. */
export function PracticeEnd({
  name,
  course,
  backTo,
  onRestart,
  results,
}: OpeningPracticeProps & { results: LineResult[] }) {
  useFrame({ title: "Practice", board: true, tabBar: false });
  const router = useRouter();
  const rows = describeResults(course, results);
  // The first slip is the one worth another look.
  const [picked, setPicked] = useState(() =>
    Math.max(
      0,
      rows.findIndex(({ isClean }) => !isClean)
    )
  );
  const { line, slips } = results[picked];
  const missed = slips.length ? Math.min(...slips) : undefined;
  const moves = movesBefore(course, line, line.path.length);
  const missedAt =
    missed === undefined
      ? moves.length
      : moves.length - line.path.length + missed + 1;
  const [look, setLook] = useState<{ line: number; ply: number }>();
  const ply = look?.line === picked ? look.ply : missedAt;
  const lookAt = (to: number) => setLook({ line: picked, ply: to });
  const at = boardAt(moves.slice(0, ply));
  const you = sideOf(course);
  const [flipped, setFlipped] = useState(false);

  return (
    <BoardLayout
      header={
        <div className="flex h-control-lg items-center gap-12">
          <IconButton
            icon="arrow-left"
            label="Back to the opening"
            variant="secondary"
            size="large"
            onClick={() => void router.push(backTo)}
          />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate type-title-m text-primary">Practice</h1>
            <p className="truncate type-body-s text-secondary">
              {name}, {results.length}{" "}
              {results.length === 1 ? "branch" : "branches"} played
            </p>
          </div>
        </div>
      }
      board={
        <Board
          {...at}
          silent
          game={`end ${picked}`}
          orientation={flipped === (you === "white") ? "black" : "white"}
          label={`Board from the line with ${rows[picked].name}`}
          arrows={
            missed !== undefined && ply === missedAt && at.lastMove
              ? [{ ...at.lastMove, kind: "best" }]
              : []
          }
        />
      }
      controls={
        <BoardControlBar
          position={
            ply ? nameMove({ start: "" }, ply - 1, moves[ply - 1]) : "Start"
          }
          atStart={ply === 0}
          atEnd={ply === moves.length}
          onFirst={() => lookAt(0)}
          onPrevious={() => lookAt(ply - 1)}
          onNext={() => lookAt(ply + 1)}
          onLast={() => lookAt(moves.length)}
          onFlip={() => setFlipped((is) => !is)}
        />
      }
      panel={
        <div className="flex flex-col gap-16 desktop:pt-76">
          <Explanation
            about="end"
            words={{
              tag: { label: "Practice finished", tone: "green", icon: "check" },
              ...describeEnd(results),
            }}
          />
          <section className="flex flex-col gap-32 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-28">
            <div className="flex flex-col gap-20">
              <h2 className="type-body-s text-secondary">
                Press one to see it on the board
              </h2>
              <ul className="flex flex-col gap-8">
                {rows.map(({ moves, name: line, text, isClean }, i) => (
                  <li key={moves}>
                    <button
                      type="button"
                      aria-pressed={i === picked}
                      onClick={() => {
                        setPicked(i);
                        setLook(undefined);
                      }}
                      className="flex min-h-56 w-full items-center gap-12 rounded-lg bg-inset px-16 py-8 text-left focus-ring transition-colors motion-fast hover:bg-inset-strong aria-pressed:bg-signal-subtle"
                    >
                      <SideDot side={you === "white" ? "black" : "white"} />
                      <span className="min-w-64 type-mono-notation text-primary">
                        {line}
                      </span>
                      <span className="flex-1 type-body-m text-secondary">
                        {text}
                      </span>
                      <span
                        className={
                          isClean
                            ? "text-status-success"
                            : "text-status-warning"
                        }
                      >
                        <Icon name={isClean ? "check" : "history"} size={16} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-8">
              <Button
                label="Go to the opening"
                variant="primary"
                trailingIcon="arrow-right"
                onClick={() => void router.push(backTo)}
              />
              <Button label="Practise again" onClick={onRestart} />
            </div>
          </section>
        </div>
      }
    />
  );
}
