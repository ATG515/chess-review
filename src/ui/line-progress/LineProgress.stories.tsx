import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { LineProgress, type LineState } from "./LineProgress";

const NEW: LineState = { branches: 3, seen: 0, learnt: 0 };
const PARTLY_SEEN: LineState = { branches: 3, seen: 1, learnt: 0 };
const SEEN: LineState = { branches: 3, seen: 3, learnt: 0 };
const PARTLY_LEARNT: LineState = { branches: 3, seen: 2, learnt: 1 };
const LEARNT: LineState = { branches: 3, seen: 3, learnt: 3 };

const meta = {
  title: "Openings/Line progress",
  component: LineProgress,
  args: {
    lines: [PARTLY_SEEN, LEARNT, PARTLY_LEARNT, SEEN, SEEN, NEW, NEW],
    detailed: true,
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof LineProgress>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("img", {
        name: "Lines: 1 learnt, 1 partly learnt, 2 seen, 1 partly seen, 2 new",
      })
    ).toBeVisible();
    await expect(canvas.getByText("2 seen")).toBeVisible();
    await expect(canvas.getByText("1 partly seen")).toBeVisible();
  },
};

export const BarOnly: Story = { args: { detailed: false } };

export const AllLearnt: Story = {
  args: { lines: Array.from({ length: 7 }, () => LEARNT) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("7 learnt")).toBeVisible();
    await expect(canvas.queryByText("0 new")).toBeNull();
  },
};
