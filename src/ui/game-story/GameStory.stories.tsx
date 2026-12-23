import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { GameStory } from "./GameStory";

const meta = {
  title: "Chess/Game story",
  component: GameStory,
  args: {
    headline: { first: "You were losing,", second: "and turned it around." },
    story:
      "The game was level until your queen left the pawn on d5 without protection, and White took it. You stayed close, and when White’s bishop stepped away from the pawn on c4, your rook came in and won the game.",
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

export const Default: Story = {};
export const OneLineHeadline: Story = {
  args: { headline: { first: "How the game went" } },
};
