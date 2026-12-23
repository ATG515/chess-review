import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { GameStory } from "./GameStory";

const openMove = fn();

const meta = {
  title: "Chess/Game story",
  component: GameStory,
  args: {
    headline: { first: "You were losing,", second: "and turned it around." },
    story:
      "The game was level until your queen left the pawn on d5 without protection, and White took it. You stayed close, and when White’s bishop stepped away from the pawn on c4, your rook came in and won the game.",
    lessons: [
      {
        title: "Check what you leave behind",
        text: "You left something to take three times. Before you let go of a piece, see what it was protecting.",
        move: "10… Rb8",
        onOpen: openMove,
      },
      {
        title: "Slow down when it matters",
        text: "You played three of your five costliest moves in five seconds or less.",
        move: "24… Qg6",
        onOpen: fn(),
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
} satisfies Meta<typeof GameStory>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: /Go to 10… Rb8/ })
    );
    await expect(openMove).toHaveBeenCalled();
  },
};
export const NothingToWorkOn: Story = {
  args: {
    headline: { first: "A steady win", second: "from start to finish." },
    lessons: [],
  },
};
