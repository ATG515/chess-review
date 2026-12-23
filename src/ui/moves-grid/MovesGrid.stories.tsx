import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { SAMPLE_MOVES, SAMPLE_QUALITY } from "../lib/sampleGame";
import { MovesGrid } from "./MovesGrid";

const meta = {
  title: "Chess/Moves grid",
  component: MovesGrid,
  args: {
    white: "You",
    black: "sinafatai",
    ply: 37,
    onSelect: fn(),
    moves: SAMPLE_MOVES.map((san, i) => ({
      san,
      quality: SAMPLE_QUALITY[i + 1],
    })),
  },
  decorators: [
    (Story) => (
      <div className="flex h-dvh w-full max-w-menu flex-col rounded-xl bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MovesGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Example(args) {
    const [ply, setPly] = useState(args.ply);
    return <MovesGrid {...args} ply={ply} onSelect={setPly} />;
  },
  play: async ({ canvas }) => {
    const move = canvas.getByRole("button", { name: "Bf1" });
    await userEvent.click(move);
    await expect(move).toHaveAttribute("aria-current", "step");
  },
};

/** Only the first moves have been played so far. */
export const Short: Story = {
  args: { moves: SAMPLE_MOVES.slice(0, 5).map((san) => ({ san })), ply: 5 },
};

/** A game from a position where it was Black's turn. */
export const BlackStarts: Story = {
  args: {
    startsAt: { number: 30, black: true },
    moves: [{ san: "Kd7" }, { san: "e4" }, { san: "Kd6" }],
    ply: 1,
    sideLines: [{ base: 1, moves: [{ san: "e3" }] }],
  },
  play: async ({ canvas }) => {
    const rows = canvas.getAllByRole("listitem");
    await expect(rows[0]).toHaveTextContent(/^30Kd7$/);
    await expect(rows[1]).toHaveTextContent(/^31e4Kd631. e3$/);
  },
};

/** The player's own moves, where they left the game. */
export const SideLines: Story = {
  args: {
    ply: 6,
    onSelectSide: fn(),
    onRemoveSide: fn(),
    sideLines: [
      { base: 4, moves: [{ san: "Bc4" }, { san: "Nf6" }] },
      {
        base: 7,
        step: 2,
        moves: [
          { san: "d5", quality: "mistake" },
          { san: "exd5" },
          { san: "Nxd5" },
        ],
      },
    ],
  },
  play: async ({ args, canvas }) => {
    const move = canvas.getByRole("button", { name: "5. exd5" });
    await expect(move).toHaveAttribute("aria-current", "step");
    await userEvent.click(canvas.getByRole("button", { name: "Nxd5" }));
    await expect(args.onSelectSide).toHaveBeenCalledWith(1, 3);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Remove this line" })[0]
    );
    await expect(args.onRemoveSide).toHaveBeenCalledWith(0);
  },
};
