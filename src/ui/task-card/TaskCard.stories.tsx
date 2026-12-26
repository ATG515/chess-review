import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { TaskCard } from "./TaskCard";

const meta = {
  title: "Cards/Task card",
  component: TaskCard,
  args: {
    title: "Blunders that went past you",
    count: 5,
    fact: "of their 11 blunders went past you.",
    advice: "After each of their moves, look for what it left behind.",
    practise: { label: "Practise these 5", href: "/practice" },
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof TaskCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Practise these 5" })
    ).toHaveAttribute("href", "/practice");
  },
};
