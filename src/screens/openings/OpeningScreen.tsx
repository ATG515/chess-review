import { useEffect } from "react";
import { useRouter } from "next/router";
import { routes } from "@/config/routes";
import { linesToPractise } from "../opening-practice";
import {
  Board,
  BoardHeader,
  Button,
  ExplanationCard,
  Headline,
  IconButton,
  OpeningMap,
} from "@/ui";
import {
  countLearnt,
  findNextPath,
  isLearnt,
  labelOf,
  lineOf,
  moveAt,
  nameOf,
  otherSide,
  replayMoves,
  shareOf,
  sideAt,
  splitMoves,
} from "./course";
import { mapOf } from "./mapOf";
import { type OpeningPageProps, WithOpening } from "./WithOpening";

export const OpeningScreen = () => (
  <WithOpening>{(props) => <Opening {...props} />}</WithOpening>
);

function Opening({
  opening: { id, name, side },
  course,
  find,
  progress,
}: OpeningPageProps) {
  const router = useRouter();
  const isNew = !progress;
  // The first visit starts with the ideas.
  useEffect(() => {
    if (isNew) void router.replace(routes.openingReading(id));
  }, [isNew, id, router]);

  const start = splitMoves(course.start);
  const { fens } = replayMoves(start);
  const total = course.lines.length;
  const learnt = countLearnt(
    course.lines.map(({ san }) => san),
    progress
  );
  const answered = course.lines
    .filter(({ san }) => isLearnt(progress, [san]))
    .reduce((sum, { san }) => sum + (shareOf(find, fens.at(-1)!, san) ?? 0), 0);
  const toPractise = progress ? linesToPractise(course, progress).length : 0;
  const them = nameOf(otherSide(side));
  const next = findNextPath(course, progress);
  const line = next && lineOf(course, next);
  // The latest move of the other side, which the player will answer.
  const last = next && next.length - (next.length % 2 ? 1 : 2);
  const { columns, nodes } = mapOf(course, side, find, progress);
  const readLabel = "Read the ideas";

  if (isNew) return null;
  return (
    <div className="flex flex-col gap-16">
      <BoardHeader
        title={name}
        subtitle={`You play ${nameOf(side)}`}
        backLabel="Back to Learn Openings"
        onBack={() => void router.push(routes.openings)}
        actions={
          <>
            <span className="hidden tablet:block">
              <Button
                label={readLabel}
                variant="ghost"
                leadingIcon="book"
                href={routes.openingReading(id)}
              />
            </span>
            <span className="tablet:hidden">
              <IconButton
                icon="book"
                label={readLabel}
                onClick={() => void router.push(routes.openingReading(id))}
              />
            </span>
          </>
        }
      />
      <div className="flex flex-col gap-16 desktop:flex-row desktop:gap-32">
        <div className="flex flex-col gap-16 desktop:w-panel-lesson desktop:shrink-0">
          <section className="flex flex-col gap-20 rounded-2xl bg-ink p-20 text-on-ink shadow-elevation-1 desktop:p-28">
            <p className="type-numeral-xl">
              {Math.round((100 * learnt) / total)}%
            </p>
            <div className="flex flex-col gap-12">
              <Headline
                first={`${learnt} of ${total} lines`}
                second="learnt so far."
                size="popup"
                on="ink"
              />
              <p className="type-body-l text-on-ink-muted">
                {learnt
                  ? `Enough to answer ${answered}% of what ${them} plays.`
                  : "Play a line to its end, and it counts here."}
              </p>
            </div>
          </section>
          {toPractise > 0 && (
            <section className="flex flex-col items-start gap-20 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-28">
              <div className="flex items-start gap-20">
                <span className="type-numeral-l text-primary">
                  {toPractise}
                </span>
                <div className="flex flex-col gap-4">
                  <h2 className="type-title-l text-primary">
                    {toPractise === 1 ? "line" : "lines"} to play from memory
                  </h2>
                  <p className="type-body-m text-secondary">
                    {them} picks one each time. Fading ones come up more often.
                  </p>
                </div>
              </div>
              <Button label="Practise" href={routes.openingPractice(id)} />
            </section>
          )}
          <section className="flex flex-1 flex-col justify-between gap-20 rounded-2xl bg-surface p-20 shadow-elevation-1 max-desktop:order-first desktop:p-28">
            <div className="flex flex-col gap-12">
              {line ? (
                <>
                  <Headline
                    first={
                      last
                        ? `Go on after ${labelOf(start.length + last, next[last])},`
                        : `When ${them} plays ${labelOf(start.length, line.san)},`
                    }
                    second={line.invite.second}
                    size="panel"
                  />
                  <p className="type-body-l text-secondary">
                    {line.invite.text}
                  </p>
                </>
              ) : (
                <>
                  <Headline
                    first="You know every line"
                    second="of this opening."
                    size="panel"
                  />
                  <p className="type-body-l text-secondary">
                    Go back to the board to try your own ideas.
                  </p>
                </>
              )}
            </div>
            <Button
              label={line ? "Continue learning" : "Open the board"}
              variant="primary"
              trailingIcon="arrow-right"
              fullWidth
              href={routes.openingBoard(id, next?.join(" "))}
            />
          </section>
        </div>
        <section
          aria-label="Map"
          className="min-w-0 flex-1 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-28"
        >
          <OpeningMap
            columns={columns}
            nodes={nodes}
            onSelect={(moves) => void router.push(routes.openingMap(id, moves))}
          />
        </section>
      </div>
    </div>
  );
}

export const MapScreen = () => (
  <WithOpening>{(props) => <MapOfOpening {...props} />}</WithOpening>
);

function MapOfOpening({
  opening: { id, name, side },
  course,
  find,
  progress,
}: OpeningPageProps) {
  const router = useRouter();
  const { at } = router.query;
  const path = splitMoves(typeof at === "string" ? at : "");
  const start = splitMoves(course.start);
  const node = moveAt(course, path);
  const moves = node ? [...start, ...path] : start;
  const { fens, moves: played } = replayMoves(moves);
  const index = moves.length - 1;
  const { columns, nodes } = mapOf(course, side, find, progress, path);

  return (
    <div className="flex flex-col gap-16">
      <BoardHeader
        title={name}
        subtitle="Map"
        backLabel={`Back to ${name}`}
        onBack={() => void router.push(routes.opening(id))}
      />
      <div className="flex flex-col gap-16 desktop:flex-row desktop:gap-32">
        <div className="flex flex-col gap-16 desktop:w-panel-lesson desktop:shrink-0">
          <div className="mx-auto w-full max-w-panel-lesson">
            <Board
              fen={fens.at(-1)!}
              orientation={side}
              label={`Board after ${labelOf(index, moves[index])}`}
              lastMove={played.at(-1)}
              arrows={node?.marks?.arrows}
              rings={node?.marks?.rings}
            />
          </div>
          <ExplanationCard
            move={{ label: labelOf(index, moves[index]), side: sideAt(index) }}
            tag={{ label: "You are here", tone: "lime" }}
            first={node?.say.first ?? course.about.first}
            second={node?.say.second ?? course.about.second}
            text="Press any move on the map to see it here. Thicker branches come up more often."
          >
            <Button
              label="Go to this position"
              variant="primary"
              trailingIcon="arrow-right"
              href={routes.openingBoard(id, node && path.join(" "))}
            />
          </ExplanationCard>
        </div>
        <section
          aria-label="Map"
          className="min-w-0 flex-1 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-28"
        >
          <OpeningMap
            columns={columns}
            nodes={nodes}
            onSelect={(moves) =>
              void router.replace(routes.openingMap(id, moves), undefined, {
                scroll: false,
              })
            }
          />
        </section>
      </div>
    </div>
  );
}
