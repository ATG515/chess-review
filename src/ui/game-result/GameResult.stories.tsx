import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { GameResult } from "./GameResult";

const meta = {
  title: "Chess/Game result",
  component: GameResult,
  args: {
    outcome: "win",
    ending: "checkmate",
    reviewHref: "/games/computer%3A1",
    onPlayAgain: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameResult>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Won: Story = {
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getByRole("link", { name: "Review this game" })
    ).toHaveAttribute("href", "/games/computer%3A1");
    await userEvent.click(canvas.getByRole("button", { name: "Play again" }));
    await expect(args.onPlayAgain).toHaveBeenCalledOnce();
  },
};
export const Lost: Story = { args: { outcome: "loss", ending: "resignation" } };
export const Drawn: Story = { args: { outcome: "draw", ending: "repetition" } };

export const NotSaved: Story = {
  args: {
    problem: { text: "This game couldn’t be saved.", onRetry: fn() },
  },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.problem?.onRetry).toHaveBeenCalledOnce();
    await expect(canvas.queryByRole("link")).toBeNull();
  },
};
export const NothingToReview: Story = {
  args: { outcome: "loss", ending: "resignation", reviewHref: undefined },
};

export const Phone: Story = {
  args: { layout: "phone", onChangeLevel: fn() },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
};
