import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { SAMPLE_CHANCES, SAMPLE_QUALITY } from "../lib/sampleGame";
import { GameGraph } from "./GameGraph";

const meta = {
  title: "Chess/Game graph",
  component: GameGraph,
  args: {
    chances: SAMPLE_CHANCES,
    ply: 37,
    valueText: "19. Qg3, blunder",
    onSelect: fn(),
    moments: [22, 24, 25, 29, 37].map((ply) => ({
      ply,
      quality: SAMPLE_QUALITY[ply],
    })),
  },
  decorators: [
    (Story) => (
      <div className="w-board">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameGraph>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Example(args) {
    const [ply, setPly] = useState(args.ply);
    return <GameGraph {...args} ply={ply} onSelect={setPly} />;
  },
  play: async ({ canvas }) => {
    const slider = canvas.getByRole("slider");
    slider.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(slider).toHaveAttribute("aria-valuenow", "39");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  },
};
