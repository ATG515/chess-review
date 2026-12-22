import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { SAMPLE_MOVES } from "../lib/sampleGame";
import { MoveStrip } from "./MoveStrip";

const meta = {
  title: "Chess/Move strip",
  component: MoveStrip,
  args: { moves: SAMPLE_MOVES, ply: 37, onSelect: fn() },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MoveStrip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Example(args) {
    const [ply, setPly] = useState(args.ply);
    return <MoveStrip {...args} ply={ply} onSelect={setPly} />;
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Next move" }));
    await expect(canvas.getByRole("button", { name: "Qxa1+" })).toHaveAttribute(
      "aria-current",
      "step"
    );
  },
};
