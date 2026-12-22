import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { RecentGames } from "./RecentGames";

const meta = {
  title: "Cards/Recent games",
  component: RecentGames,
  args: {
    title: "Recent games",
    allGamesHref: "/games",
    games: [
      {
        id: "1",
        href: "/games/1",
        result: "win",
        opponent: "quiet_bishop",
        rating: 1012,
        ending: "They left the game",
        played: { day: "Rapid, yesterday", time: "7:48 pm" },
        stages: {
          afterMove10: { label: "Level", tone: "draw" },
          intoEndgame: { label: "No endgame", tone: "none" },
        },
      },
      {
        id: "2",
        href: "/games/2",
        result: "loss",
        opponent: "RookLift88",
        rating: 1037,
        ending: "You lost by checkmate",
        played: { day: "Rapid, yesterday", time: "7:20 pm" },
        stages: {
          afterMove10: { label: "Level", tone: "draw" },
          intoEndgame: { label: "Worse", tone: "loss" },
        },
      },
      {
        id: "3",
        href: "/games/3",
        result: "draw",
        opponent: "PAWNSTORMER",
        rating: 999,
        ending: "Draw by repetition",
        played: { day: "Rapid, 19 Dec", time: "9:05 pm" },
        stages: {
          afterMove10: { label: "Over early", tone: "none" },
          intoEndgame: { label: "Better", tone: "win" },
        },
      },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: "70rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RecentGames>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const [game] = canvas.getAllByRole("link", { name: /quiet_bishop/ });
    await expect(game).toHaveAttribute("href", "/games/1");
  },
};

/** Before the games are checked: when they were played instead. */
export const NotChecked: Story = {
  args: {
    title: "Your games",
    games: meta.args.games.map((game) => ({ ...game, stages: undefined })),
  },
};
