import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { OpeningCard } from "./OpeningCard";

const meta = {
  title: "Openings/Opening card",
  component: OpeningCard,
  args: {
    name: "Italian Game",
    moves: "1.e4 e5 2.Nf3 Nc6 3.Bc4",
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    lastMove: { from: "f1", to: "c4" },
    lines: Array.from({ length: 7 }, () => ({
      branches: 3,
      seen: 0,
      learnt: 0,
    })),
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
    await expect(canvas.getByText("7 lines")).toBeVisible();
    await expect(canvas.queryByRole("img")).toBeNull();
  },
};

export const Started: Story = {
  args: {
    lines: [
      { branches: 3, seen: 3, learnt: 3 },
      { branches: 3, seen: 3, learnt: 1 },
      { branches: 3, seen: 3, learnt: 0 },
      { branches: 3, seen: 1, learnt: 0 },
      { branches: 3, seen: 0, learnt: 0 },
    ],
    isStarted: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("3 seen, 1 learnt")).toBeVisible();
    await expect(
      canvas.getByRole("img", { name: /1 learnt, 1 partly learnt/ })
    ).toBeVisible();
  },
};
