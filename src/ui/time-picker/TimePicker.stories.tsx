import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { TimePicker } from "./TimePicker";

const meta = {
  title: "Chess/Time picker",
  component: TimePicker,
  args: {
    times: [
      { id: "60", start: 60, increment: 0 },
      { id: "180+2", start: 180, increment: 2 },
      { id: "300", start: 300, increment: 0 },
      { id: "600", start: 600, increment: 0 },
      { id: "900+10", start: 900, increment: 10 },
    ],
    value: "none",
    onChange: () => {},
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <TimePicker {...args} value={value} onChange={setValue} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TimePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "No limit" })).toBeChecked();
    await userEvent.click(canvas.getByRole("radio", { name: "1 minute" }));
    await expect(canvas.getByRole("radio", { name: "1 minute" })).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    await expect(
      canvas.getByRole("radio", { name: "3 minutes, plus 2 seconds a move" })
    ).toBeChecked();
  },
};
