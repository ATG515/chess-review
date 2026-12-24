import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ScoreCard } from "./ScoreCard";

const meta = {
  title: "Chess/Score card",
  component: ScoreCard,
  args: {
    name: "You",
    side: "white",
    accuracy: 75.8,
    playedLike: 1211,
  },
  decorators: [
    (Story) => (
      <div className="w-128">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScoreCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const NoPlayedLike: Story = {
  args: { playedLike: undefined },
};
