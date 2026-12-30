import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { EndgameTypeRow } from "./EndgameTypeRow";

const meta = {
  title: "Endgames/Endgame type row",
  component: EndgameTypeRow,
  args: {
    name: "Rook endings",
    pieces: [
      { color: "white", type: "rook" },
      { color: "white", type: "pawn" },
    ],
    total: 10,
    href: "/endgames?type=rook",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup rounded-2xl bg-surface p-12">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof EndgameTypeRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Rook endings 10 positions" })
    ).toHaveAttribute("href", "/endgames?type=rook");
  },
};

export const Started: Story = {
  args: { learnt: 3, passed: 2 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2 of 10 passed")).toBeVisible();
  },
};

export const OnlyLearnt: Story = {
  args: { learnt: 3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("3 of 10 learnt")).toBeVisible();
  },
};

export const Active: Story = { args: { active: true, learnt: 3, passed: 2 } };

/** A long name and many positions, on a phone of 360 px. */
export const Narrow: Story = {
  args: {
    name: "Different pieces against each other",
    total: 16,
    passed: 9,
    learnt: 4,
  },
  decorators: [
    (Story) => (
      <div style={{ width: 304 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const row = canvas.getByRole("link");
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  },
};
