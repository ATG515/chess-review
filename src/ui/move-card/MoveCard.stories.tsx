import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { MoveCard } from "./MoveCard";

const meta = {
  title: "Cards/Move card",
  component: MoveCard,
  args: {
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    side: "white",
    played: "Nf3",
    better: { move: "Qxf7#", from: "h5", to: "f7" },
    opponent: "Anna",
    source: "Move 4, 19 Dec",
    result: "loss",
    href: "/games/chesscom%3A1?move=7&habit=missed-chances",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof MoveCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const link = canvas.getByRole("link", { name: /Against Anna/ });
    await expect(link).toHaveAttribute("href", args.href);
    await expect(link).toHaveTextContent("Better was");
  },
};

export const LongName: Story = {
  args: { opponent: "averyveryverylongusername2026", side: "black" },
};

/** When no better move is known. */
export const WithoutBetterMove: Story = { args: { better: undefined } };
