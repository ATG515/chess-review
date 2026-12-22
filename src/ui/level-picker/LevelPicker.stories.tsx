import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { LevelPicker } from "./LevelPicker";

const meta = {
  title: "Chess/Level picker",
  component: LevelPicker,
  args: {
    value: "even",
    onChange: () => {},
    levels: [
      { id: "beginner", name: "Beginner", rating: 600 },
      { id: "casual", name: "Casual", rating: 800 },
      { id: "even", name: "Even match", rating: 1040 },
      { id: "tough", name: "Tough", rating: 1320 },
      { id: "expert", name: "Expert", rating: 2000 },
      { id: "unbeatable", name: "Unbeatable", rating: 3190 },
    ],
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <LevelPicker {...args} value={value} onChange={setValue} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LevelPicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const tough = canvas.getByRole("radio", { name: "Tough, about 1320" });
    await userEvent.click(tough);
    await expect(tough).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    await expect(
      canvas.getByRole("radio", { name: "Expert, about 2000" })
    ).toBeChecked();
  },
};
