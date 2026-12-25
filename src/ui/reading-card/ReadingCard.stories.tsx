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

/** A long wait. The button leads to something to do meanwhile. */
export const WithAction: Story = {
  args: {
    wait: {
      title: "Ready in about 30 minutes.",
      body: "Review a game meanwhile, or come back later. Keep this tab open.",
    },
    action: { label: "Review games", href: "#" },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Ready in about 30 minutes.")
    ).toBeInTheDocument();
  },
};

/** The first time takes longest, so the badge says that it stays the only one. */
export const FirstTime: Story = {
  args: {
    ...WithAction.args,
    badge: {
      label: "First time only",
      note: "You won’t have to wait like this again.",
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("First time only")).toBeInTheDocument();
  },
};

/** Games are still being collected, so nobody knows how many there will be. */
export const Collecting: Story = {
  args: { done: 12, total: undefined, caption: "games found" },
};
