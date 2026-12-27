import { useEffect, useMemo, useState } from "react";
import {
  loadOpeningCourse,
  loadOpeningLesson,
  loadOpeningLines,
  type OpeningCourse,
  type OpeningId,
  type OpeningLesson,
  type OpeningLines,
} from "@/lib/learn";
import { type OpeningProgress, progress } from "@/lib/progress";
import { type FindPosition, positionFinder } from "./course";

/** What the player has done in every opening. Undefined while it is read. */
export function useOpeningProgress(): OpeningProgress[] | undefined {
  const [known, setKnown] = useState<OpeningProgress[]>();
  useEffect(() => {
    let wanted = true;
    const read = () =>
      progress.listOpenings().then(
        (openings) => {
          if (wanted) setKnown(openings);
        },
        (error) => {
          console.error(error);
          // The lessons work without it.
          if (wanted) setKnown((before) => before ?? []);
        }
      );
    void read();
    const stop = progress.subscribeOpenings(() => void read());
    return () => {
      wanted = false;
      stop();
    };
  }, []);
  return known;
}

/** Saves in the background. The lesson goes on when that fails. */
export const saveQuietly = (saving: Promise<unknown>) =>
  void saving.catch(console.error);

export interface OpeningData {
  course: OpeningCourse;
  lesson: OpeningLesson;
  lines: OpeningLines;
  find: FindPosition;
}

/** Undefined while it loads. */
export function useOpeningData(
  id: OpeningId | undefined
): OpeningData | "missing" | "failed" | undefined {
  const [loaded, setLoaded] = useState<{
    id: OpeningId;
    data: Omit<OpeningData, "find"> | "missing" | "failed";
  }>();
  useEffect(() => {
    if (!id) return;
    let wanted = true;
    Promise.all([
      loadOpeningCourse(id),
      loadOpeningLesson(id),
      loadOpeningLines(id),
    ]).then(
      ([course, lesson, lines]) => {
        if (!wanted) return;
        setLoaded({ id, data: course ? { course, lesson, lines } : "missing" });
      },
      (error) => {
        console.error(error);
        if (wanted) setLoaded({ id, data: "failed" });
      }
    );
    return () => {
      wanted = false;
    };
  }, [id]);

  const data = loaded?.id === id ? loaded?.data : undefined;
  return useMemo(
    () =>
      typeof data === "object"
        ? { ...data, find: positionFinder(data.lines) }
        : data,
    [data]
  );
}
