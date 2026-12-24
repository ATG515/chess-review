import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { ChoiceList } from "./ChoiceList";

const meta = {
  title: "Forms/Choice list",
  component: ChoiceList,
  args: {
    label: "How far back",
    value: "3-months",
    onChange: () => {},
    items: [
      {
        value: "month",
        label: "Last month",
        note: "41 games",
        detail: "Takes about 2 minutes to check",
      },
      {
        value: "3-months",
        label: "Last 3 months",
        note: "96 games",
        detail: "Takes about 5 minutes to check",
      },
      {
        value: "year",
        label: "Last year",
        note: "300+ games",
        detail: "Still counting",
      },
    ],
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <ChoiceList {...args} value={value} onChange={setValue} />;
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChoiceList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const month = canvas.getByRole("radio", { name: /^Last month, 41 games/ });
    await userEvent.click(month);
    await expect(month).toBeChecked();
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      canvas.getByRole("radio", { name: /^Last 3 months/ })
    ).toBeChecked();
  },
};
