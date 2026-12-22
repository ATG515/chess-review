import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { GameDots } from "./GameDots";

const meta = {
  title: "Cards/Game dots",
  component: GameDots,
  args: { label: "Games checked", collected: 37, total: 37, checked: 24 },
  decorators: [
    (Story) => (
      <div className="w-phone bg-ink p-16 tablet:w-fit">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameDots>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Checking: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("progressbar", { name: "Games checked" });
    await expect(bar).toHaveAttribute("aria-valuetext", "24 of 37");
    await expect(bar.children).toHaveLength(37);
  },
};

/** The site doesn't say how many games there will be. */
export const Collecting: Story = {
  args: {
    label: "Games collected",
    collected: 22,
    total: undefined,
    checked: 0,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar")).toHaveAttribute(
      "aria-valuetext",
      "22 so far"
    );
  },
};

/** 300 games still make four rows. */
export const ManyGames: Story = {
  args: { collected: 300, total: 300, checked: 150 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar").children).toHaveLength(40);
  },
};
