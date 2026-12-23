import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Chess } from "chess.js";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { LineExplorer } from "./LineExplorer";

const MOVES = "Nd2 Qd4+ Kh1 Rb8 Nf1 Bd7 Rd1 Kf8".split(" ");
const chess = new Chess(
  "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1N2/P1P3PP/R3Q1K1 w - - 0 19"
);
const BOARDS = MOVES.map((san) => {
  const { from, to } = chess.move(san);
  return { fen: chess.fen(), from, to };
});

const meta = {
  title: "Chess/Line explorer",
  component: LineExplorer,
  args: {
    rank: "Best line",
    score: { cp: 440 },
    winChance: 83,
    moves: MOVES,
    boards: BOARDS,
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
    boards: undefined,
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

/** Rest the mouse on a move to see the board after it. */
export const HoverAMove: Story = {
  play: async ({ args, canvas }) => {
    const preview = () => document.querySelector("[data-line-preview]");
    await userEvent.hover(canvas.getByRole("button", { name: "19. Nd2" }));
    await waitFor(() => expect(preview()).toHaveTextContent("19. Nd2"));
    await userEvent.hover(canvas.getByRole("button", { name: "Qd4+" }));
    await waitFor(() => expect(preview()).toHaveTextContent("19… Qd4+"));
    await userEvent.click(canvas.getByRole("button", { name: "Qd4+" }));
    await expect(args.onStep).toHaveBeenCalledWith(1);
    await userEvent.unhover(canvas.getByRole("button", { name: "Qd4+" }));
    await waitFor(() => expect(preview()).toBeNull());
  },
};
