import { useEffect, useMemo, useReducer, useState } from "react";
import { Chess } from "chess.js";
import { useRouter } from "next/router";
import type { MoveQuality } from "@/core";
import { routes } from "@/config/routes";
import type { OpeningCourse } from "@/lib/learn";
import { getLegalMoves } from "@/lib/play/legalMoves";
import { type OpeningProgress, progress as saved } from "@/lib/progress";
import {
  type BoardMove,
  type BoardProps,
  Button,
  ExplanationCard,
  type ExplanationCardProps,
  type MoveChoice,
  MoveChoices,
  MovesGrid,
  type Square,
} from "@/ui";
import {
  type BoardMoves,
  isOff,
  moveBoard,
  shownMoves,
  shownPly,
} from "./boardMoves";
import {
  commonMoves,
  countLines,
  findNextPath,
  isLearnt,
  isSeen,
  labelOf,
  lineOf,
  moveAt,
  movesAfter,
  nameOf,
  nextOnTheWay,
  otherSide,
  replayMoves,
  shareOf,
  sideAt,
  splitMoves,
  whyInOpening,
} from "./course";
import { evaluationAt } from "./evaluationAt";
import { OpeningBoard } from "./OpeningBoard";
import { reasonFor } from "./offLine";
import { useOffLine } from "./useOffLine";
import { saveQuietly } from "./useOpenings";
import { type OpeningPageProps, WithOpening } from "./WithOpening";

const TAG: Partial<Record<MoveQuality, string>> = {
  inaccuracy: "Inaccuracy",
  mistake: "Mistake",
  blunder: "Blunder",
};

/** More arrows than this hide the pieces. */
const MOST_ARROWS = 3;

export function LearnScreen() {
  const { at } = useRouter().query;
  const from = typeof at === "string" ? at : "";
  return (
    <WithOpening>
      {(props) => (
        <Learning key={`${props.opening.id} ${from}`} {...props} from={from} />
      )}
    </WithOpening>
  );
}

/** The player makes every move of a line, from the very first one. */
const FROM_THE_START: BoardMoves = { line: [], ply: 0 };

/**
 * A position picked on the map. A branch that ends here is seen by playing its
 * last move, not before.
 */
const openAt = (course: OpeningCourse, path: string[]): BoardMoves => {
  const known = movesAfter(course, path) ? path : [];
  const line = [...splitMoves(course.start), ...known];
  const isEnd = known.length > 0 && !movesAfter(course, known)?.length;
  return { line, ply: line.length - (isEnd ? 1 : 0) };
};

function Learning({
  opening: { id, name, side },
  course,
  lesson,
  lines,
  find,
  progress,
  from,
}: OpeningPageProps & { from: string }) {
  const [state, dispatch] = useReducer(moveBoard, undefined, () =>
    from ? openAt(course, splitMoves(from)) : FROM_THE_START
  );
  // The line to learn now, after the opening's own moves.
  const [goal, setGoal] = useState(() =>
    from ? undefined : findNextPath(course, progress)
  );
  const [pointed, setPointed] = useState<string>();
  const [flipped, setFlipped] = useState(false);

  useEffect(() => saveQuietly(saved.startOpening(id)), [id]);

  const start = splitMoves(course.start);
  const moves = shownMoves(state);
  const ply = shownPly(state);
  const isAway = isOff(state);
  const played = useMemo(() => replayMoves(moves), [moves]);
  const fen = played.fens[ply];
  const last = played.moves[ply - 1];
  const turn = sideAt(ply);
  const them = nameOf(otherSide(side));

  // Only on the line: what comes after the opening's own moves.
  const path = isAway ? undefined : state.line.slice(start.length, ply);
  const inOpening = !isAway && ply < start.length;
  const node = path?.length ? moveAt(course, path) : undefined;
  // Most boards of the course come with a score. The engine reads the others.
  const { words, scores } = useOffLine(
    last && (isAway || find(fen)?.cp === undefined)
      ? {
          fens: [played.fens[ply - 1], fen],
          uci: last.uci,
          index: ply - 1,
        }
      : undefined,
    side
  );
  const offLine = isAway ? words : undefined;
  const judged = typeof offLine === "object" ? offLine : undefined;
  const next = isAway
    ? undefined
    : nextOnTheWay([...start, ...(goal ?? [])], moves.slice(0, ply));
  const isDone = !!path?.length && !movesAfter(course, path)?.length;

  const choices = ((): MoveChoice[] => {
    if (isAway) {
      return (judged?.choices ?? []).map((choice) => ({
        ...choice,
        isSideline: true,
      }));
    }
    if (inOpening) {
      const san = start[ply];
      return [
        {
          san,
          label: labelOf(ply, san),
          // The rows have no full stop.
          why: (
            whyInOpening(lesson, start, ply) ?? `Leads to the ${name}`
          ).replace(/\.$/, ""),
          share: shareOf(find, fen, san),
        },
      ];
    }
    const known = movesAfter(course, path!) ?? [];
    const common = commonMoves(find, lines, fen, turn === side)
      .filter((san) => !known.some((move) => move.san === san))
      .map((san) => ({ san, why: reasonFor(fen, san, side) }));
    // A way through the course that is over needs no more moves.
    if (!known.length) return [];
    return [...known, ...common].map(({ san, why }, index) => ({
      isSideline: index >= known.length,
      san,
      label: labelOf(ply, san),
      why,
      share: shareOf(find, fen, san),
      tag:
        turn === side && index === 0
          ? "Main line"
          : san === next
            ? "This line"
            : undefined,
      progress:
        turn === side || !isSeen(progress, [...path!, san])
          ? undefined
          : isLearnt(progress, [...path!, san])
            ? "learnt"
            : "seen",
    }));
  })();

  const play = (san: string) => {
    setPointed(undefined);
    const known =
      !isAway &&
      (inOpening
        ? san === start[ply]
        : !!movesAfter(course, path!)?.some((move) => move.san === san));
    dispatch({ type: "play", san, known });
    if (!known || inOpening) return;
    const reached = [...path!, san];
    // The player's own moves count. The other side's only lead to them.
    if (turn !== side) return;
    const moves = reached.join(" ");
    saveQuietly(
      movesAfter(course, reached)?.length
        ? saved.saveReachedBranch(id, moves)
        : saved.saveSeenBranch(id, moves)
    );
  };

  const onMove = ({ from, to, promotion }: BoardMove) => {
    const letter = promotion && (promotion === "knight" ? "n" : promotion[0]);
    play(new Chess(fen).move({ from, to, promotion: letter }).san);
  };

  const card = ((): Omit<ExplanationCardProps, "steady"> => {
    const move = ply
      ? { label: labelOf(ply - 1, moves[ply - 1]), side: sideAt(ply - 1) }
      : undefined;
    if (isAway) {
      if (offLine === "failed") {
        return {
          move,
          first: "This move",
          second: "couldn’t be checked.",
          text: "Go back to the line, or try another move.",
        };
      }
      if (!judged) {
        return { move, first: "Let’s see", second: "what that does." };
      }
      return {
        move,
        ...judged.say,
        tag: judged.isMistake
          ? {
              label: TAG[judged.quality]!,
              tone: judged.quality === "blunder" ? "coral" : "amber",
            }
          : { label: "From the engine", icon: "engine", tone: "blue" },
      };
    }
    if (isDone) {
      return isLearnt(progress, path!)
        ? { move, first: "You’ve learnt", second: "this line." }
        : {
            move,
            first: "You’ve seen",
            second: "this line.",
            text: "Pass it in practice, and you’ve learnt it.",
          };
    }
    if (node) return { move, ...node.say };
    const why = whyInOpening(lesson, start, ply - 1);
    if (!ply) {
      const last = goal?.length
        ? labelOf(start.length + goal.length - 1, goal.at(-1)!)
        : undefined;
      return {
        tag: { label: last ? `The line with ${last}` : "Start", tone: "lime" },
        first: "Play this line",
        second: "from the first move.",
        text: "You make the moves for both sides. The arrow shows the next one.",
      };
    }
    if (inOpening) {
      return {
        move,
        first: "On the way to",
        second: `the ${name}.`,
        text: why,
      };
    }
    return {
      move,
      first: course.about.first,
      second: course.about.second,
      text: [why, `Now see how ${them} can answer.`].filter(Boolean).join(" "),
    };
  })();

  const marks = ((): Pick<BoardProps, "arrows" | "rings" | "quality"> => {
    const arrowTo = (
      san: string,
      kind: "best" | "alternative" | "threat"
    ): NonNullable<BoardProps["arrows"]> => {
      const { from, to } = new Chess(fen).move(san);
      return [{ from, to, kind }];
    };
    const isListed = choices.some(({ san }) => san === pointed);
    if (pointed && isListed) return { arrows: arrowTo(pointed, "best") };
    if (judged?.isMistake) {
      return {
        quality: judged.quality,
        arrows: choices
          .slice(0, 1)
          .flatMap(({ san }) => arrowTo(san, "threat")),
        rings: judged.squares.map((square) => ({
          square: square as Square,
          kind: "danger",
        })),
      };
    }
    if (isDone) return { arrows: node?.ahead?.arrows };
    // One arrow only on the way to the line that is being learnt.
    if (next) return { ...node?.marks, arrows: arrowTo(next, "best") };
    // The first arrow is drawn last, on top of the others.
    const arrows = choices
      .slice(0, MOST_ARROWS)
      .flatMap(({ san, tag }) => arrowTo(san, tag ? "best" : "alternative"))
      .reverse();
    const own = node?.marks;
    return {
      arrows: choices.length > 1 ? arrows : [...(own?.arrows ?? []), ...arrows],
      rings: own?.rings,
    };
  })();

  const position = state.off;
  const base = position?.base ?? 0;
  const { seen } = countLines(
    course.lines.map(({ san }) => san),
    progress
  );
  const legalMoves = useMemo(() => getLegalMoves(new Chess(fen)), [fen]);

  return (
    <OpeningBoard
      title={name}
      subtitle={
        isAway
          ? "Off the line"
          : isDone
            ? `${seen} of ${course.lines.length} lines seen`
            : `You play ${nameOf(side)}`
      }
      back={{ label: `Back to ${name}`, href: routes.opening(id) }}
      links={[
        {
          label: "Read the ideas",
          icon: "book",
          href: routes.openingReading(id),
        },
        {
          label: "Map",
          icon: "grid",
          href: routes.openingMap(
            id,
            state.line.slice(start.length, isAway ? base : ply).join(" ")
          ),
        },
      ]}
      board={{
        fen,
        orientation: flipped ? otherSide(side) : side,
        lastMove: last,
        legalMoves,
        onMove,
        ...marks,
      }}
      evaluation={evaluationAt(played.fens.slice(0, ply + 1), find, scores)}
      moves={moves}
      ply={ply}
      onStep={(next) => {
        setPointed(undefined);
        dispatch({ type: "step", ply: next });
      }}
      onFlip={() => setFlipped(!flipped)}
      action={
        isAway
          ? {
              label: base
                ? `Back to ${labelOf(base - 1, state.line[base - 1])}`
                : "Back to the start",
              onSelect: () => dispatch({ type: "back" }),
            }
          : undefined
      }
      fill
    >
      <ExplanationCard steady {...card} tone={isAway ? "danger" : "accent"} />
      {isDone && node?.ahead && (
        <section className="flex shrink-0 flex-col gap-8 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
          <h2 className="type-title-l text-primary">Your ideas from here</h2>
          <p className="type-body-l text-secondary">{node.ahead.text}</p>
        </section>
      )}
      {isDone ? (
        <LineDone
          course={course}
          progress={progress}
          path={path!}
          openingHref={routes.opening(id)}
          onLearn={(path) => {
            setGoal(path);
            dispatch({ type: "restart", ...FROM_THE_START });
          }}
        />
      ) : (
        <MoveChoices
          title={turn === side ? "Your moves" : `${them}’s moves`}
          side={turn}
          moves={choices}
          empty={
            judged
              ? "The game ends here."
              : offLine === "failed"
                ? "No moves to show."
                : "Looking for the best moves"
          }
          onPlay={play}
          onPoint={setPointed}
        />
      )}
      <section className="hidden min-h-moves-min flex-1 flex-col overflow-hidden rounded-2xl bg-surface shadow-elevation-1 desktop:flex">
        <MovesGrid
          white={side === "white" ? "You" : "White"}
          black={side === "black" ? "You" : "Black"}
          moves={state.line.map((san) => ({ san }))}
          ply={state.ply}
          onSelect={(next) => {
            dispatch({ type: "back" });
            dispatch({ type: "step", ply: next });
          }}
          sideLines={
            position && [
              {
                base: position.base,
                moves: position.sans.map((san) => ({ san })),
                step: position.step || undefined,
              },
            ]
          }
          onSelectSide={(_, step) => dispatch({ type: "stepOff", step })}
          onRemoveSide={() => dispatch({ type: "forget" })}
        />
      </section>
    </OpeningBoard>
  );
}

function LineDone({
  course,
  progress,
  path,
  openingHref,
  onLearn,
}: {
  course: OpeningCourse;
  progress: OpeningProgress | undefined;
  path: string[];
  openingHref: string;
  onLearn: (path: string[]) => void;
}) {
  // Saving takes a moment, and this line shouldn't come up as the next one.
  const branch = path.join(" ");
  const now = new Date().toISOString();
  const next = findNextPath(course, {
    opening: course.id,
    startedAt: now,
    lastAt: now,
    practised: [],
    learnt: [],
    ...progress,
    seen: [...(progress?.seen ?? []), { moves: branch, seenAt: now }],
    halfway: (progress?.halfway ?? []).filter(
      ({ moves }) => !`${branch} `.startsWith(`${moves} `)
    ),
  });
  const line = next && lineOf(course, next);
  const label =
    next &&
    labelOf(splitMoves(course.start).length + next.length - 1, next.at(-1)!);
  return (
    <section className="flex shrink-0 flex-col gap-20 rounded-2xl bg-surface p-20 shadow-elevation-1 desktop:p-24">
      <div className="flex flex-col gap-4">
        <h2 className="type-title-l text-primary">
          {line ? `Next line: ${label}` : "That was the last one"}
        </h2>
        <p className="type-body-l text-secondary">
          {line
            ? line.invite.text
            : "You’ve played every line of this opening to its end."}
        </p>
      </div>
      <div className="flex flex-wrap gap-8">
        <Button
          label="Go to the opening"
          variant="primary"
          trailingIcon="arrow-right"
          href={openingHref}
        />
        {next && (
          <Button label="See the next line" onClick={() => onLearn(next)} />
        )}
      </div>
    </section>
  );
}
