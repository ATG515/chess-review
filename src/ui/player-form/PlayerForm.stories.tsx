import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { PlayerForm } from "./PlayerForm";

const meta = {
  title: "Cards/Player form",
  component: PlayerForm,
  args: {
    won: 20,
    drawn: 0,
    lost: 17,
    recent: [
      "loss",
      "loss",
      "win",
      "win",
      "win",
      "loss",
      "win",
      "win",
      "win",
      "win",
    ],
  },
} satisfies Meta<typeof PlayerForm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("20 won · 17 lost")).toBeInTheDocument();
  },
};

export const WithDraws: Story = {
  args: {
    won: 18,
    drawn: 3,
    lost: 16,
    recent: ["loss", "win", "draw", "win", "win"],
  },
};

export const WithRating: Story = {
  args: { rating: { value: 1036, label: "rapid rating" } },
};
