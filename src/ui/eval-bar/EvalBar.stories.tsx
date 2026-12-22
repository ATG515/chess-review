import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EvalBar } from "./EvalBar";

const meta = {
  title: "Chess/Eval bar",
  component: EvalBar,
  args: { score: { cp: 80 }, whiteWinChance: 57 },
  decorators: [
    (Story) => (
      <div className="flex flex h-dvh py-32">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof EvalBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WhiteBetter: Story = {};
export const BlackBetter: Story = {
  args: { score: { cp: -580 }, whiteWinChance: 9 },
};
export const Equal: Story = { args: { score: { cp: 0 }, whiteWinChance: 50 } };
export const Mate: Story = {
  args: { score: { mate: -3 }, whiteWinChance: 0 },
};
export const BlackAtTheBottom: Story = { args: { orientation: "black" } };
