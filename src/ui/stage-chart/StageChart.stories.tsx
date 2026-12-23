import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { type ChartBar, StageChart } from "./StageChart";

const blocks = (bar: string, coral: number, quiet = 0): ChartBar["blocks"] =>
  Array.from({ length: coral + quiet }, (_, index) => ({
    id: `${bar} ${index}`,
    tone: index < coral ? "coral" : "quiet",
  }));

const meta = {
  title: "Cards/Stage chart",
  component: StageChart,
  args: {
    selected: "better",
    selectedBlock: "better 1",
    onSelect: fn(),
    bars: [
      {
        id: "better",
        value: "17",
        label: "You were ahead",
        shortLabel: "Ahead",
        note: "One every 10 moves",
        shortNote: "Every 10 moves",
        blocks: blocks("better", 17),
      },
      {
        id: "level",
        value: "6",
        label: "It was level",
        shortLabel: "Level",
        note: "One every 16 moves",
        shortNote: "Every 16 moves",
        blocks: blocks("level", 0, 6),
      },
      {
        id: "worse",
        value: "2",
        label: "You were behind",
        shortLabel: "Behind",
        note: "One every 50 moves",
        shortNote: "Every 50 moves",
        blocks: blocks("worse", 0, 2),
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
        onSelect={(bar, block) => {
          setSelected(bar);
          args.onSelect(bar, block);
        }}
      />
    );
  },
  play: async ({ args, canvas, canvasElement }) => {
    const level = canvas.getByRole("button", { name: /level/i });
    await userEvent.click(level);
    await expect(level).toHaveAttribute("aria-pressed", "true");
    const block = canvasElement.querySelector('[data-block="better 4"]');
    await userEvent.click(block!);
    await expect(args.onSelect).toHaveBeenLastCalledWith("better", "better 4");
  },
};

/** One block is one game. Only the coral ones went wrong. */
export const Games: Story = {
  args: {
    selected: "d5",
    selectedBlock: "d5 0",
    bars: [
      {
        id: "d5",
        value: "3/6",
        shortValue: "3",
        label: "1…d5",
        note: "Behind in 3 of 6 games",
        shortNote: "of 6 behind",
        blocks: blocks("d5", 3, 3),
      },
      {
        id: "g6",
        value: "1/6",
        shortValue: "1",
        label: "1…g6",
        note: "Behind in 1 of 6",
        shortNote: "of 6 behind",
        blocks: blocks("g6", 1, 5),
      },
      {
        id: "other",
        value: "0/10",
        shortValue: "0",
        label: "Other openings",
        shortLabel: "Other",
        note: "Never behind",
        shortNote: "of 10 behind",
        blocks: blocks("other", 0, 10),
        disabled: true,
      },
    ],
  },
};

export const ManyBlocks: Story = {
  args: {
    selected: "better",
    selectedBlock: "better 20",
    bars: [
      {
        id: "better",
        value: "96",
        label: "You were ahead",
        shortLabel: "Ahead",
        note: "One every 11 moves",
        blocks: blocks("better", 96),
      },
      {
        id: "level",
        value: "40",
        label: "It was level",
        shortLabel: "Level",
        note: "One every 18 moves",
        blocks: blocks("level", 0, 40),
      },
    ],
  },
};
