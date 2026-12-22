import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PlayerRow } from "./PlayerRow";

const meta = {
  title: "Chess/Player row",
  component: PlayerRow,
  args: {
    name: "You",
    side: "white",
    rating: 1027,
    fen: "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19",
    clock: { seconds: 394 },
  },
  decorators: [
    (Story) => (
      <div className="max-w-board">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlayerRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Playing: Story = {
  args: { clock: { seconds: 42, active: true } },
};
export const NameOnly: Story = {
  args: { rating: undefined, fen: undefined, clock: undefined },
};
export const LongNameOnAPhone: Story = {
  args: { name: "AVeryLongUsernameIndeed2009" },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
};
