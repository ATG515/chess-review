import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MiniBoard } from "./MiniBoard";

const meta = {
  title: "Chess/Mini board",
  component: MiniBoard,
  args: {
    fen: "1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17",
    label: "Final position",
  },
  decorators: [
    (Story) => (
      <div className="size-128">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MiniBoard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const InDanger: Story = { args: { inDanger: "e6" } };
export const FromBlacksSide: Story = {
  args: { orientation: "black", lastMove: { from: "d1", to: "d8" } },
};
