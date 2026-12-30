import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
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
/** The widest numbers keep some room on both sides. */
export const LongNumbers: Story = {
  render: () => (
    <div className="flex gap-16">
      <EvalBar score={{ cp: -1240 }} whiteWinChance={2} />
      <EvalBar score={{ cp: 8860 }} whiteWinChance={99} />
      <EvalBar score={{ cp: -15240 }} whiteWinChance={1} />
      <EvalBar score={{ mate: 24 }} whiteWinChance={100} />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const text of ["−12.4", "+88.6", "−152", "M24"]) {
      const number = canvas.getByText(text);
      const range = document.createRange();
      range.selectNodeContents(number);
      const { width } = range.getBoundingClientRect();
      await expect(width).toBeLessThanOrEqual(number.clientWidth - 2);
    }
  },
};
/** Above the board on a phone. Your side is on the left. */
export const Flat: Story = {
  render: () => (
    <div className="flex w-phone flex-col gap-16">
      <EvalBar flat score={{ cp: 620 }} whiteWinChance={91} />
      <EvalBar flat score={{ cp: -80 }} whiteWinChance={43} />
      <EvalBar
        flat
        score={{ cp: -620 }}
        whiteWinChance={9}
        orientation="black"
      />
    </div>
  ),
};
export const BlackAtTheBottom: Story = { args: { orientation: "black" } };
