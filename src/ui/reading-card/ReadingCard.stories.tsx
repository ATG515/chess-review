import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ReadingCard } from "./ReadingCard";

const meta = {
  title: "Cards/Reading card",
  component: ReadingCard,
  args: {
    title: "Reading your games",
    done: 24,
    total: 37,
    caption: "of 37 games",
  },
  decorators: [
    (Story) => (
      <div style={{ width: "46rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ReadingCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "24"
    );
  },
};

/** Games are still being collected, so nobody knows how many there will be. */
export const Collecting: Story = {
  args: { done: 12, total: undefined, caption: "games found" },
};
