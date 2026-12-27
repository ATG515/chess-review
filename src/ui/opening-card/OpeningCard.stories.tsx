import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { OpeningCard } from "./OpeningCard";

const meta = {
  title: "Openings/Opening card",
  component: OpeningCard,
  args: {
    name: "Italian Game",
    moves: "1…e5 2.Nf3 Nc6 3.Bc4",
    tagline: "Aim at f7, then build a centre",
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    lines: 7,
    learnt: 0,
    href: "/openings/italian",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof OpeningCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link")).toHaveAttribute(
      "href",
      "/openings/italian"
    );
  },
};

export const Started: Story = { args: { learnt: 3 } };
