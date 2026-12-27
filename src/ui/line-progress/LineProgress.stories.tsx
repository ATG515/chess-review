import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { LineProgress } from "./LineProgress";

const meta = {
  title: "Openings/Line progress",
  component: LineProgress,
  args: { lines: 7, seen: 3, learnt: 1, detailed: true },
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
      canvas.getByRole("img", { name: "Lines learnt: 1 of 7 done" })
    ).toBeVisible();
    await expect(canvas.getByText("2 seen")).toBeVisible();
    await expect(canvas.getByText("4 new")).toBeVisible();
  },
};

export const BarOnly: Story = { args: { detailed: false } };

export const AllLearnt: Story = {
  args: { seen: 7, learnt: 7 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("7 learnt")).toBeVisible();
    await expect(canvas.queryByText("0 new")).toBeNull();
  },
};
