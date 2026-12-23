import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { InsightCard } from "./InsightCard";

const meta = {
  title: "Cards/Insight card",
  component: InsightCard,
  args: {
    count: 20,
    countLabel: "of 54 chances missed",
    title: "Your opponents slip, and you often let them off.",
    advice:
      "When they move, look at what it left behind before you go on with your plan.",
    example: {
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      side: "white",
      better: { move: "Qxf7#", from: "h5", to: "f7" },
      played: "Nf3",
      source: "Against Anna, move 4",
      href: "/games/chesscom%3A1?move=7",
    },
    all: {
      label: "See all 20 missed chances",
      href: "/home/habits/missed-chances",
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: "24rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof InsightCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Better was").nextSibling).toHaveTextContent(
      "Qxf7#"
    );
    await expect(
      canvas.getByRole("link", { name: "See the move" })
    ).toHaveAttribute("href", "/games/chesscom%3A1?move=7");
    await expect(
      canvas.getByRole("link", { name: "See all 20 missed chances" })
    ).toHaveAttribute("href", "/home/habits/missed-chances");
  },
};

/** When no better move is known. */
export const WithoutExample: Story = { args: { example: undefined } };
