import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Board } from "../board/Board";
import { EvalBar } from "../eval-bar/EvalBar";
import { PlayerRow } from "../player-row/PlayerRow";
import { BoardLayout } from "./BoardLayout";

const FEN = "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19";

const meta = {
  title: "Chess/Board layout",
  component: BoardLayout,
  parameters: { layout: "fullscreen" },
  args: {
    above: <PlayerRow name="sinafatai" side="black" fen={FEN} />,
    below: <PlayerRow name="You" side="white" fen={FEN} />,
    board: <Board fen={FEN} label="Board, White at the bottom" />,
    panel: (
      <div className="h-full min-h-128 rounded-lg bg-surface p-20 type-body-m text-secondary">
        The panel goes here
      </div>
    ),
  },
} satisfies Meta<typeof BoardLayout>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Play: Story = {};
export const WithEvalBar: Story = {
  args: { side: <EvalBar score={{ cp: -580 }} whiteWinChance={9} /> },
};
/** The bar is as tall as the board, with or without the players' rows. */
export const EvalBarWithoutPlayers: Story = {
  args: { ...WithEvalBar.args, above: undefined, below: undefined },
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("img", { name: "Black is ahead by 5.8" });
    const board = canvas.getByLabelText("Board, White at the bottom");
    await expect(bar.clientHeight).toBeGreaterThan(0);
    await expect(
      Math.abs(
        bar.getBoundingClientRect().height -
          board.getBoundingClientRect().height
      )
    ).toBeLessThanOrEqual(2);
  },
};
