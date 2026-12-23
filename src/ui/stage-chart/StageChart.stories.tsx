import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { StageChart } from "./StageChart";

const meta = {
  title: "Cards/Stage chart",
  component: StageChart,
  args: {
    selected: "better",
    onSelect: fn(),
    bars: [
      {
        id: "better",
        value: 164,
        label: "You were ahead",
        shortLabel: "Ahead",
      },
      {
        id: "level",
        value: 70,
        label: "It was level",
        shortLabel: "Level",
      },
      {
        id: "worse",
        value: 31,
        label: "You were behind",
        shortLabel: "Behind",
      },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-settings bg-surface p-24">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof StageChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Example(args) {
    const [selected, setSelected] = useState(args.selected);
    return (
      <StageChart
        {...args}
        selected={selected}
        onSelect={(bar) => {
          setSelected(bar);
          args.onSelect(bar);
        }}
      />
    );
  },
  play: async ({ args, canvas }) => {
    const level = canvas.getByRole("button", { name: /level/i });
    await userEvent.click(level);
    await expect(level).toHaveAttribute("aria-pressed", "true");
    await expect(args.onSelect).toHaveBeenLastCalledWith("level");
  },
};

/** A few blunders stay low. */
export const Few: Story = {
  args: {
    bars: [
      { id: "better", value: 2, label: "You were ahead" },
      { id: "level", value: 1, label: "It was level" },
      {
        id: "worse",
        value: 0,
        label: "You were behind",
        disabled: true,
      },
    ],
  },
};
