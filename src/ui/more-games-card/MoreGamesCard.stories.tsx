import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { MoreGamesCard } from "./MoreGamesCard";

const meta = {
  title: "Cards/More games card",
  component: MoreGamesCard,
  args: {
    title: "Stats from 100 games so far",
    body: "Next update at 200 games, in about 9 minutes. Keep this tab open.",
    done: 110,
    total: 500,
    step: 100,
  },
} satisfies Meta<typeof MoreGamesCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "22"
    );
    await expect(canvas.getByText("110 of 500 games read")).toBeInTheDocument();
  },
};

/** The parts are as wide as their games, so the last one can be narrow. */
export const UnevenTotal: Story = { args: { total: 219 } };

/** The next statistics are being worked out. */
export const Updating: Story = {
  args: { body: "Updating now. Keep this tab open.", done: 200 },
};
