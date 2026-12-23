import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { InsightCard, type InsightExample } from "./InsightCard";

const CASES: InsightExample[] = [
  {
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    side: "white",
    better: { move: "Qxf7#", from: "h5", to: "f7" },
    played: "Nf3",
    opponent: "Anna",
    moveNumber: 4,
    href: "/games/chesscom%3A1?move=7",
  },
  {
    fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    side: "black",
    better: { move: "Qh4#", from: "d8", to: "h4" },
    played: "Nc6",
    opponent: "averyveryverylongusername2026",
    moveNumber: 2,
    href: "/games/chesscom%3A2?move=4",
  },
];

const meta = {
  title: "Cards/Insight card",
  component: InsightCard,
  args: {
    count: 20,
    countLabel: "of 54 chances missed",
    title: "Your opponents slip, and you often let them off.",
    example: CASES[0],
    number: 1,
    of: 2,
    onPrevious: fn(),
    onNext: fn(),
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
  render: function Cases(args) {
    const [index, setIndex] = useState(0);
    return (
      <InsightCard
        {...args}
        example={CASES[index]}
        number={index + 1}
        onPrevious={() => setIndex(index - 1)}
        onNext={() => setIndex(index + 1)}
      />
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: /See all 20 missed chances/ })
    ).toHaveAttribute("href", "/home/habits/missed-chances");
    const better = () => canvas.getByText("Better was").nextSibling;
    const link = () => canvas.getByRole("link", { name: "See the move" });
    await expect(better()).toHaveTextContent("Qxf7#");

    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(better()).toHaveTextContent("Qh4#");
    await expect(link()).toHaveAttribute("href", CASES[1].href);
    // Nowhere further to go.
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(canvas.getByText("2 of 2")).toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Previous" }));
    await expect(link()).toHaveAttribute("href", CASES[0].href);
  },
};

/** With a single case there is nothing to go through. */
export const OneCase: Story = { args: { count: 1, of: 1 } };

/** When no better move is known. */
export const WithoutBetterMove: Story = {
  args: { example: { ...CASES[0], better: undefined } },
};
