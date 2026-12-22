import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { GamesSoFarCard } from "./GamesSoFarCard";

const meta = {
  title: "Cards/Games so far card",
  component: GamesSoFarCard,
  args: {
    headline: "Play 7 more rapid games to see your patterns.",
    games: 3,
    needed: 10,
    action: { label: "Review your last game", href: "/games/1" },
  },
  decorators: [
    (Story) => (
      <div style={{ width: "46rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GamesSoFarCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoGames: Story = {
  args: {
    headline: "Play 10 rapid games to see your patterns.",
    games: 0,
    action: undefined,
  },
};
