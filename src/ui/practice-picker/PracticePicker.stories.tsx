import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { PracticePicker } from "./PracticePicker";

const meta = {
  title: "Chess/Practice picker",
  component: PracticePicker,
  args: {
    current: "a",
    onPick: () => {},
    moves: [
      {
        id: "a",
        fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16",
        side: "white",
        opponent: "PaulsFriend",
      },
      {
        id: "b",
        fen: "r5k1/ppp2pp1/3p1q1p/3P4/6b1/2PB1N2/P1P2PPP/R3Q1K1 w - - 0 1",
        side: "white",
        opponent: "RookLifter",
      },
      {
        id: "c",
        fen: "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
        side: "black",
        opponent: "A_player_with_the_longest_name",
      },
    ],
  },
  render: function Example(args) {
    const [current, setCurrent] = useState(args.current);
    return <PracticePicker {...args} current={current} onPick={setCurrent} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-board">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof PracticePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const second = canvas.getByRole("button", {
      name: "Move against RookLifter",
    });
    await userEvent.click(second);
    await expect(second).toHaveAttribute("aria-current", "step");
  },
};
export const OneFound: Story = {
  args: {
    current: "b",
    moves: meta.args.moves.map((move, i) => ({ ...move, found: i === 0 })),
  },
};
