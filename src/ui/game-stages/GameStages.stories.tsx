import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { GameStageCard, GameStages } from "./GameStages";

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
      },
      {
        id: "middlegame",
        title: "Middlegame",
        moves: "Moves 11–23",
        verdict: "slips",
        text: "You went in level and finished well ahead. Your costliest move was 17… Qc5.",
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
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.queryByRole("button")).toBeNull();

    // The moves show only while the heading is hovered.
    const page = within(document.body);
    await expect(page.queryByText("Moves 11–23")).toBeNull();
    await userEvent.hover(canvas.getByText("Middlegame"));
    await waitFor(() => expect(page.getByText("Moves 11–23")).toBeVisible());
    await userEvent.unhover(canvas.getByText("Middlegame"));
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
      },
      {
        id: "middlegame",
        title: "Middlegame",
        moves: "Moves 11–30",
        verdict: "well",
        text: "You went in level and came out a little ahead.",
      },
      {
        id: "endgame",
        title: "Endgame",
        moves: "Moves 31–48",
        verdict: "well",
        text: "You went in a little ahead and finished well ahead.",
      },
    ],
  },
};

/** The stage of the move on the board, on top of the analysis. */
export const OneStage: Story = {
  render: ({ stages }) => <GameStageCard {...stages[0]} />,
};
