import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { FilterChips } from "./FilterChips";

const meta = {
  title: "Basics/Filter chips",
  component: FilterChips,
  args: {
    label: "Result",
    value: "all",
    onChange: () => {},
    chips: [
      { value: "all", label: "All" },
      { value: "won", label: "Won" },
      { value: "lost", label: "Lost" },
      { value: "drawn", label: "Drawn" },
    ],
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <FilterChips {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof FilterChips>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Lost" }));
    await expect(canvas.getByRole("radio", { name: "Lost" })).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "All" })).not.toBeChecked();
  },
};
