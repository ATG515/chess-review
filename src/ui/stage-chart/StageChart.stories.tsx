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
        value: "164",
        label: "You were ahead",
        shortLabel: "Ahead",
        amount: 164,
      },
      {
        id: "level",
        value: "70",
        label: "It was level",
        shortLabel: "Level",
        amount: 70,
      },
      {
        id: "worse",
        value: "31",
        label: "You were behind",
        shortLabel: "Behind",
        amount: 31,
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

/** The bar is every game. The coral part went wrong. */
export const Games: Story = {
  args: {
    selected: "d5",
    bars: [
      { id: "d5", value: "30/61", label: "1…d5", amount: 30, of: 61 },
      { id: "g6", value: "12/60", label: "1…g6", amount: 12, of: 60 },
      {
        id: "other",
        value: "0/98",
        label: "Other openings",
        shortLabel: "Other",
        amount: 0,
        of: 98,
        disabled: true,
      },
    ],
  },
};

/** A few blunders stay low. */
export const Few: Story = {
  args: {
    bars: [
      { id: "better", value: "2", label: "You were ahead", amount: 2 },
      { id: "level", value: "1", label: "It was level", amount: 1 },
      {
        id: "worse",
        value: "0",
        label: "You were behind",
        amount: 0,
        disabled: true,
      },
    ],
  },
};
