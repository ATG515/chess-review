import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { GameStory } from "./GameStory";

const meta = {
  title: "Chess/Game story",
  component: GameStory,
  args: {
    headline: { first: "You were losing,", second: "and turned it around." },
    story:
      "Level until your queen left the d5 pawn unguarded and White took it. You stayed close. When White’s bishop stepped away from the c4 pawn, your rook came in and won the game.",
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
