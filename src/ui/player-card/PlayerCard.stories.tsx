import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { PlayerCard } from "./PlayerCard";

const meta = {
  title: "Cards/Player card",
  component: PlayerCard,
  args: {
    username: "ATG_515",
    site: "Chess.com",
    ratings: [
      { label: "Rapid", rating: 1036 },
      { label: "Blitz", rating: 788 },
      { label: "Bullet", rating: 504 },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlayerCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithRatings: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("definition")[0]).toHaveTextContent(
      "1036"
    );
  },
};

export const WithNote: Story = {
  args: {
    username: "new_player",
    note: "Play one on Chess.com, then check again.",
  },
};

/** A new account has no ratings yet. */
export const NameOnly: Story = {
  args: { username: "a_very_long_username_1234567", ratings: [] },
};
