import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { LineExplorer } from "./LineExplorer";

const meta = {
  title: "Chess/Line explorer",
  component: LineExplorer,
  args: {
    rank: "Best line",
    score: { cp: 440 },
    winChance: 83,
    moves: "Nd2 Qd4+ Kh1 Rb8 Nf1 Bd7 Rd1 Kf8".split(" "),
    startsAt: { number: 19, black: false },
    open: false,
    onToggle: fn(),
    onStep: fn(),
    onPlay: fn(),
    idea: "Move the knight and keep the queen on e1, where she protects your rook.",
    stepNote: "Your knight steps out of the bishop’s attack.",
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LineExplorer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
export const Open: Story = { args: { open: true } };
export const LowChance: Story = {
  args: {
    rank: "You played this",
    score: { mate: -1 },
    winChance: 0,
    moves: ["Kh1", "Rxf1#"],
    startsAt: { number: 26, black: false },
  },
};
export const OpenAndStep: Story = {
  render: function Example(args) {
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState(0);
    return (
      <LineExplorer
        {...args}
        open={open}
        onToggle={() => setOpen(!open)}
        step={step}
        onStep={setStep}
      />
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Best line/ }));
    await userEvent.click(
      canvas.getByRole("button", { name: "Next move in this line" })
    );
    // The card fades in, so it can still be see-through at this point.
    await waitFor(() => expect(canvas.getByText("Move 2 of 8")).toBeVisible());
  },
};
