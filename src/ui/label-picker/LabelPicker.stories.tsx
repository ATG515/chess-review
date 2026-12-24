import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { LabelPicker } from "./LabelPicker";

const meta = {
  title: "Chess/Label picker",
  component: LabelPicker,
  args: {
    label: "What should this move be?",
    value: "great",
    onChange: () => {},
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <LabelPicker {...args} value={value} onChange={setValue} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LabelPicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "Great" })).toBeChecked();
    await userEvent.click(canvas.getByRole("radio", { name: "Good" }));
    await expect(canvas.getByRole("radio", { name: "Good" })).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("radio", { name: "Book" })).toBeChecked();
  },
};
