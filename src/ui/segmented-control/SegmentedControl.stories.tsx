import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { SegmentedControl } from "./SegmentedControl";

const meta = {
  title: "Basics/Segmented control",
  component: SegmentedControl,
  args: {
    label: "Period",
    value: "week",
    onChange: () => {},
    items: [
      { value: "week", label: "Week" },
      { value: "month", label: "Month" },
      { value: "all", label: "All time" },
    ],
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <SegmentedControl {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof SegmentedControl>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Month" }));
    await expect(canvas.getByRole("radio", { name: "Month" })).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("radio", { name: "All time" })).toBeChecked();
  },
};

export const Two: Story = {
  args: {
    label: "View",
    value: "moves",
    items: [
      { value: "moves", label: "Moves" },
      { value: "summary", label: "Summary" },
    ],
  },
};
