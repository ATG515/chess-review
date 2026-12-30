import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { EndgameCard } from "./EndgameCard";

const meta = {
  title: "Endgames/Endgame card",
  component: EndgameCard,
  args: {
    name: "Build a bridge",
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
    side: "white",
    goal: "Win",
    difficulty: "easy",
    href: "/endgames/lucena",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof EndgameCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Build a bridge Win Easy" })
    ).toHaveAttribute("href", "/endgames/lucena");
  },
};

/** The one to practise now. */
export const Next: Story = {
  args: { difficulty: "difficult", cue: "Next" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Difficult")).toBeVisible();
    await expect(canvas.getByText("Next")).toBeVisible();
  },
};

export const Learnt: Story = { args: { status: "learnt" } };

export const Passed: Story = {
  args: { goal: "Hold the draw", status: "passed" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Passed")).toBeVisible();
  },
};

/** Two beside each other on a phone. The tags go under each other. */
export const OnAPhone: Story = {
  args: { goal: "Hold the draw", difficulty: "intermediate", status: "passed" },
  decorators: [
    (Story) => (
      <div style={{ width: 150 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const card = canvas.getByRole("link");
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
  },
};
