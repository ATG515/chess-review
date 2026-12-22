import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { SidePicker } from "./SidePicker";

const meta = {
  title: "Chess/Side picker",
  component: SidePicker,
  args: { value: "white", onChange: () => {} },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <SidePicker {...args} value={value} onChange={setValue} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SidePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Black" }));
    await expect(canvas.getByRole("radio", { name: "Black" })).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("radio", { name: "Random" })).toBeChecked();
  },
};
