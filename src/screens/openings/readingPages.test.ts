import { expect, it } from "vitest";
import { loadOpeningCourse, type OpeningCourse } from "@/lib/learn";
import { pagesOf } from "./readingPages";

it("goes through every idea before the next step", async () => {
  const course = (await loadOpeningCourse("italian")) as OpeningCourse;
  const { pawns, keys, plans } = course;
  const pages = pagesOf(course);
  const inStep = (step: number) => pages.filter((page) => page.step === step);

  expect(pages.map(({ step }) => step)).toEqual(
    [...pages].sort((a, b) => a.step - b.step).map(({ step }) => step)
  );
  expect(inStep(0)).toHaveLength(1);
  expect(inStep(1)).toHaveLength(1);
  expect(inStep(2).map(({ picked }) => picked)).toEqual([
    ...pawns.items.keys(),
  ]);
  expect(inStep(3)).toHaveLength(keys.items.length);
  expect(inStep(4)).toHaveLength(
    plans.mine.items.length + plans.theirs.items.length
  );
  expect(pages.at(-1)?.plan).toBe("theirs");
});
