import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import type { Mark } from "../lib/ResultMark";
import { LastGamesCard } from "./LastGamesCard";

const toGames = (letters: string) =>
  [...letters].map((letter, index) => ({
    id: String(index),
    mark: ({ w: "win", d: "draw", l: "loss" }[letter] ?? "none") as Mark,
  }));

const meta = {
  title: "Cards/Last games card",
  component: LastGamesCard,
  args: {
    title: "Your last 20 rapid games",
    headline: "You lost 5 games you were winning.",
    note: "Winning one of them instead would have been worth about 30 rating points.",
    games: toGames("ww-l-ww-ll-wll-www-w"),
    action: { label: "Practise 3 moves", href: "/practice" },
  },
  decorators: [
    (Story) => (
      <div style={{ width: "46rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LastGamesCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const won = canvas.getByText("You were winning, and won");
    await expect(won.nextSibling).toHaveTextContent("9");
    await expect(canvas.queryByText("You were winning, and drew")).toBeNull();
  },
};

/** The line for draws is there only when there is one. */
export const WithDraws: Story = {
  args: {
    headline: "You let 5 wins slip.",
    games: toGames("ww-d-ww-ll-wll-www-w"),
  },
};

/** Fewer than 20 games, and nothing to practise. */
export const NothingToPractise: Story = {
  args: {
    title: "Your last 13 rapid games",
    headline: "You won every game you were winning.",
    games: toGames("ww---ww--w-ww"),
    action: undefined,
  },
};
