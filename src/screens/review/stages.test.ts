import { describe, expect, it } from "vitest";
import { stageAt } from "./stages";

const stage = (id: string, last?: number) => ({
  id,
  title: id,
  text: "",
  last,
});

describe("the stage of a move", () => {
  const stages = [
    stage("opening", 20),
    stage("middlegame"),
    stage("endgame", 55),
  ];

  it("starts in the opening and changes after a stage's last move", () => {
    expect(stageAt(stages, 0)?.id).toBe("opening");
    expect(stageAt(stages, 20)?.id).toBe("opening");
  });

  it("skips a stage that the game never reached", () => {
    expect(stageAt(stages, 21)?.id).toBe("endgame");
    expect(stageAt(stages, 55)?.id).toBe("endgame");
  });
});
