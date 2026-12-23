import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { FormCard, type FormGame } from "./FormCard";

const toGames = (results: string): FormGame[] =>
  [...results].map((letter, index) => {
    const result = letter === "w" ? "win" : letter === "d" ? "draw" : "loss";
    const accuracy = 66 + ((index * 7) % 25);
    return {
      id: String(index),
      href: `/games/${index}`,
      accuracy,
      result,
      label: `${accuracy}%, ${{ win: "won", draw: "drew", loss: "lost" }[result]} against Anna`,
    };
  });

const meta = {
  title: "Cards/Form card",
  component: FormCard,
  args: {
    headline: "You blunder less than you did.",
    body: "1.5 blunders a game in your last 10, and 2.3 in the 10 before.",
    games: toGames("wwllwlwllwlwwlllwwlw"),
    averages: { before: 76, now: 79 },
    facts: [
      { label: "Accuracy when you win", value: "80%" },
      { label: "Accuracy when you lose", value: "75%" },
      { label: "Blunders a game lately", value: "1.5" },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: "46rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FormCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("link")).toHaveLength(20);
    await expect(canvas.queryByText("Drew")).toBeNull();
  },
};

/** Too few games to compare two halves. */
export const FewGames: Story = {
  args: {
    headline: "How well you played, game by game.",
    body: "After 20 games, you see here if you’re improving.",
    games: toGames("wlwwlwlwwlw"),
    averages: undefined,
    facts: meta.args.facts.slice(0, 2),
  },
};

export const WithDraws: Story = {
  args: { games: toGames("wwldwlwldwlwwldlwwlw") },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Drew")).toBeVisible();
  },
};
