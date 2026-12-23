import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PracticeResult } from "./PracticeResult";

const meta = {
  title: "Chess/Practice result",
  component: PracticeResult,
  args: {
    fen: "1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 2 16",
    side: "white",
    opponent: "PaulsFriend",
    playedMove: "Qb7",
    best: { move: "Qb8+", from: "b3", to: "b8" },
    outcome: "first-try",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof PracticeResult>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FirstTry: Story = {};
export const SecondTry: Story = { args: { outcome: "second-try" } };
export const Shown: Story = { args: { outcome: "shown" } };
/** Without the best move, so that it can be tried again. */
export const TryAgain: Story = {
  args: { best: undefined, outcome: "skipped" },
};
