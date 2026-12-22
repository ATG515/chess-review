import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EmptyState } from "./EmptyState";

const meta = {
  title: "Basics/Empty state",
  component: EmptyState,
  args: {
    title: "No games",
    accent: "yet.",
    body: "Add your Chess.com or Lichess username to see your games here.",
    action: { label: "Add username" },
  },
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = {};

export const Inline: Story = {
  args: {
    size: "inline",
    icon: "search",
    title: "No games match",
    accent: undefined,
    body: "Nothing fits these filters.",
    action: { label: "Clear filters" },
  },
};
