import { expect, it } from "vitest";
import {
  findMeasuresShape,
  findMeasuringCode,
  getMeasuresShape,
  getMeasuresVersion,
} from "../scripts/measures-version";

it("covers the code that measures games, and no screens", () => {
  const { files, packages } = findMeasuringCode(process.cwd());
  expect(files).toEqual(
    expect.arrayContaining([
      "src/lib/stats/measureGame.ts",
      "src/lib/stats/blunderCause.ts",
      "src/lib/engine/relabel.ts",
      "src/lib/engine/helpers/moveClassification.ts",
    ])
  );
  expect(files.filter((file) => /^src\/(ui|screens|pages)/.test(file))).toEqual(
    []
  );
  expect(packages).toContain("chess.js");
  expect(getMeasuresVersion(process.cwd())).toMatch(/^[0-9a-f]{16}$/);
});

it("finds every type that the measures are made from", () => {
  const shape = findMeasuresShape(process.cwd());
  expect([...shape.keys()]).toEqual(
    expect.arrayContaining([
      "GameMeasures",
      "MeasuredMove",
      "Fault",
      "BlunderCause",
      "MOVE_QUALITIES",
    ])
  );
  expect(getMeasuresShape(process.cwd())).toMatch(/^[0-9a-f]{16}$/);
});
