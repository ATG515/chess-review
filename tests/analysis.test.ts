import { afterEach, describe, expect, it } from "vitest";
import { getEvaluateGameParams, getGameFromPgn } from "@/lib/chess";
import { AnalysisPreset } from "@/lib/engine/presets";
import { UciEngine } from "@/lib/engine/uciEngine";
import { MoveClassification } from "@/types/enums";
import { OPERA_GAME } from "./games";
import { createNodeEngine } from "./nodeEngine";

let engine: UciEngine | undefined;

afterEach(() => engine?.shutdown());

const analyse = async (preset: AnalysisPreset, workersNb: number) => {
  engine?.shutdown();
  engine = await createNodeEngine();
  const { settings, ...result } = await engine.evaluateGame({
    ...getEvaluateGameParams(getGameFromPgn(OPERA_GAME)),
    preset,
    workersNb,
  });
  return { settings, result };
};

describe("analysing a game", () => {
  it.each<AnalysisPreset>(["quick", "standard"])(
    "gives identical results however the work is shared out (%s)",
    async (preset) => {
      const first = await analyse(preset, 1);
      const second = await analyse(preset, 3);

      expect(second.result).toEqual(first.result);
      expect(first.settings.preset).toBe(preset);
    },
    120_000
  );

  it("finds what happened in a famous game", async () => {
    const { result } = await analyse("standard", 2);
    const labels = result.positions.map((p) => p.moveClassification);

    // One position before each move, and one after the last.
    expect(result.positions).toHaveLength(34);
    expect(result.positions.at(-1)?.lines[0].mate).toBe(1);
    expect(result.accuracy.white).toBeGreaterThan(result.accuracy.black);
    // 16. Qb8+, giving up the queen to force checkmate.
    expect(labels[31]).toBe(MoveClassification.Splendid);
  }, 120_000);

  it("only calls a move forced when it was the only legal one", async () => {
    const { result } = await analyse("quick", 2);
    const forced = result.positions.flatMap((p, i) =>
      p.moveClassification === MoveClassification.Forced ? [i] : []
    );

    // 16... Nxb8 was Black's only legal move.
    expect(forced).toEqual([32]);
  }, 120_000);
});
