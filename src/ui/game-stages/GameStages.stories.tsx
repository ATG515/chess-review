import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { GameStages } from "./GameStages";

const openMiddlegame = fn();

const meta = {
  title: "Chess/Game stages",
  component: GameStages,
  args: {
    stages: [
      {
        id: "opening",
        title: "Opening",
        name: "Queen’s Gambit Accepted: Central Variation",
        moves: "Moves 1–10",
        verdict: "costly",
        text: "The moves followed known openings up to move 3. You came out of it level. Your costliest move was 9… Nd3+.",
        onOpen: fn(),
      },
      {
        id: "middlegame",
        title: "Middlegame",
        moves: "Moves 11–23",
        verdict: "slips",
        text: "You went in level and finished well ahead. Your costliest move was 17… Qc5.",
        onOpen: openMiddlegame,
      },
      {
        id: "endgame",
        title: "Endgame",
        text: "The game was over before the endgame.",
      },
    ],
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameStages>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^Middlegame/ }));
    await expect(openMiddlegame).toHaveBeenCalled();
  },
};
export const PlayedWell: Story = {
  args: {
    stages: [
      {
        id: "opening",
        title: "Opening",
        name: "Italian Game",
        moves: "Moves 1–10",
        verdict: "perfect",
        text: "You came out of it level. The engine had nothing better on any of your moves.",
        onOpen: fn(),
      },
      {
        id: "middlegame",
        title: "Middlegame",
        moves: "Moves 11–30",
        verdict: "well",
        text: "You went in level and came out a little ahead.",
        onOpen: fn(),
      },
      {
        id: "endgame",
        title: "Endgame",
        moves: "Moves 31–48",
        verdict: "well",
        text: "You went in a little ahead and finished well ahead.",
        onOpen: fn(),
      },
    ],
  },
};
