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
