import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { routes } from "@/config/routes";
import { loadOpeningCourse, OPENINGS } from "@/lib/learn";
import { dueAt, type OpeningProgress, progress } from "@/lib/progress";
import { EmptyState } from "@/ui";
import {
  type Course,
  linesToPractise,
  pickLines,
  type PracticeLine,
} from "./lines";
import { OpeningPractice } from "./OpeningPractice";
import type { LineResult } from "./practice";

interface Found {
  id: string;
  /** Another round is another mix. */
  round: number;
  course?: Course;
  lines: PracticeLine[];
}

/** Opens straight on the board, with the lines the player has seen so far. */
export function OpeningPracticePage() {
  const { isReady, query } = useRouter();
  const id = String(query.opening ?? "");
  const [round, setRound] = useState(0);
  // Kept from the first look, so saving a line doesn't change the set.
  const [found, setFound] = useState<Found>();
  const opening = OPENINGS.find((known) => known.id === id);

  useEffect(() => {
    if (!isReady) return;
    let isGone = false;
    void findLines(id).then((set) => {
      if (!isGone) setFound({ id, round, ...set });
    });
    return () => {
      isGone = true;
    };
  }, [isReady, id, round]);

  if (found?.id !== id || found.round !== round) {
    return <div role="region" aria-busy aria-label="Loading your lines" />;
  }
  const { course, lines } = found;
  const backTo = opening ? routes.opening(id) : routes.openings;
  if (!opening || !course || !lines.length) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <EmptyState
          icon="target"
          title="Nothing to practise"
          accent="yet."
          body="See a line on the board first. Then play it here from memory to learn it."
          action={{
            label: opening ? "Go to the opening" : "Choose an opening",
            href: backTo,
          }}
        />
      </div>
    );
  }
  return (
    <OpeningPractice
      key={`${id} ${round}`}
      name={opening.name}
      course={course}
      lines={lines}
      backTo={backTo}
      onLineEnd={(result) => save(id, result)}
      onRestart={() => setRound((last) => last + 1)}
    />
  );
}

const findLines = async (id: string): Promise<Omit<Found, "id" | "round">> => {
  const opening = OPENINGS.find((known) => known.id === id);
  if (!opening) return { lines: [] };
  try {
    const [course, saved] = await Promise.all([
      loadOpeningCourse(opening.id),
      progress.listOpenings(),
    ]);
    const known = saved.find((one: OpeningProgress) => one.opening === id);
    if (!course || !known) return { course, lines: [] };
    const now = new Date();
    const isNeeded = ({ moves }: PracticeLine) => {
      const due = dueAt(known, moves);
      const isLearnt = known.learnt.some((line) => line.moves === moves);
      return !isLearnt || (due !== undefined && due <= now);
    };
    return {
      course,
      lines: pickLines(linesToPractise(course, known), isNeeded),
    };
  } catch (error) {
    console.error(error);
    return { lines: [] };
  }
};

const save = (id: string, { line, slips }: LineResult) => {
  // Practice goes on without it.
  progress
    .savePractisedBranch(id, line.moves, !slips.length)
    .catch(console.error);
};
