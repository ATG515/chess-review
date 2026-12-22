import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";
import { RatingsCard } from "./RatingsCard";
import { RatingsSummary } from "./RatingsSummary";

const meta = {
  title: "Cards/Ratings card",
  component: RatingsCard,
  args: {
    ratings: [
      {
        id: "rapid",
        label: "Rapid",
        rating: 1036,
        points: [
          1021, 1090, 1157, 1109, 1132, 1112, 1131, 1104, 1130, 1098, 1118,
          1101, 1075, 1082, 1064, 1049, 1021, 1032, 1040, 1036,
        ],
        from: "2 Dec",
        games: "20 games",
        to: "21 Dec",
      },
      {
        id: "blitz",
        label: "Blitz",
        rating: 788,
        points: [741, 730, 744, 763, 775, 788],
        from: "2 Dec",
        games: "6 games",
        to: "21 Dec",
      },
      {
        id: "bullet",
        label: "Bullet",
        rating: 504,
        points: [],
        empty: {
          title: "No bullet games since July 2024",
          body: "Your graph starts again with your next one.",
        },
      },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: "23rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RatingsCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Opening one closes the other, and the card keeps its height. */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const rapid = canvas.getByRole("button", { name: /^Rapid/ });
    const blitz = canvas.getByRole("button", { name: /^Blitz/ });
    const height = canvasElement.offsetHeight;
    await expect(rapid).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(blitz);
    await expect(blitz).toHaveAttribute("aria-expanded", "true");
    await expect(rapid).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.getByText("6 games")).toBeInTheDocument();
    await expect(canvasElement.offsetHeight).toBe(height);

    // Without a graph the room is the same.
    await userEvent.click(canvas.getByRole("button", { name: /^Bullet/ }));
    await expect(canvasElement.offsetHeight).toBe(height);
    await userEvent.click(blitz);

    // One is always open.
    await userEvent.click(blitz);
    await expect(blitz).toHaveAttribute("aria-expanded", "true");
  },
};

/** The highest point isn't named when it is also the latest. */
export const AtTheirBest: Story = { args: { initialOpen: "blitz" } };

export const NoRecentGames: Story = { args: { initialOpen: "bullet" } };

/** Before there are ten games. Nothing opens. */
export const Summary: Story = {
  render: ({ ratings }) => (
    <RatingsSummary
      ratings={ratings.map((item) => ({
        ...item,
        points: item.points.slice(0, 3),
      }))}
    />
  ),
};
