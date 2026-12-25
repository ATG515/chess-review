import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { FilterChips } from "../filter-chips/FilterChips";
import { type StageBar, StageChart } from "./StageChart";

const createBar = (
  id: string,
  ahead: number,
  level: number,
  behind: number,
  change: Partial<StageBar> = {}
): StageBar => ({
  id,
  label: id,
  count: ahead + level + behind,
  ahead,
  level,
  behind,
  opens: true,
  ...change,
});

const TOP = { id: "", label: "All first moves" };
const FIRST_MOVES = [
  createBar("1…d5", 6, 8, 9, { isCore: true }),
  createBar("1…c6", 9, 9, 3),
  createBar("1…e5", 4, 6, 8),
  createBar("1…g6", 3, 9, 5),
  createBar("1…e6", 5, 5, 2),
  createBar("other", 2, 6, 2, { label: "Other first moves" }),
];
const AFTER_D5 = [
  createBar("Queen’s Pawn", 3, 4, 4),
  createBar("Scandinavian", 2, 3, 3),
  createBar("Queen’s Gambit Declined", 1, 1, 2, { opens: false }),
];

const meta = {
  title: "Cards/Stage chart",
  component: StageChart,
  args: {
    trail: [TOP],
    bars: FIRST_MOVES,
    unit: "game",
    moment: "After move 10",
    onSelect: fn(),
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
    const [open, setOpen] = useState("");
    return (
      <StageChart
        {...args}
        trail={open ? [TOP, { id: open, label: open }] : [TOP]}
        bars={open ? AFTER_D5 : FIRST_MOVES}
        onSelect={(id) => {
          setOpen(id);
          args.onSelect(id);
        }}
      />
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /1…d5/ }));
    // The new bars fade in.
    await waitFor(() => expect(canvas.getByText("Scandinavian")).toBeVisible());
    // The keyboard goes on from here, not from the top of the page.
    await expect(canvas.getByText("1…d5")).toHaveFocus();
    await userEvent.click(
      canvas.getByRole("button", { name: "All first moves" })
    );
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: /1…g6/ })).toBeVisible()
    );
  },
};

/** Pressed, but there is nothing more to split. */
export const Selected: Story = {
  args: {
    trail: [TOP, { id: "1…d5", label: "1…d5" }],
    bars: AFTER_D5,
    selected: "Queen’s Gambit Declined",
  },
};

export const Blunders: Story = {
  args: {
    trail: [{ id: "", label: "All reasons" }],
    bars: [
      createBar("Left something to be taken", 6, 1, 1, { isCore: true }),
      createBar("Walked into a tactic", 0, 3, 0, { opens: false }),
      createBar("Missed winning material", 1, 0, 0, { opens: false }),
      createBar("Weakened your position", 1, 0, 0, { opens: false }),
    ],
    unit: "blunder",
    moment: "Before the blunder",
  },
};

export const WithFilter: Story = {
  args: {
    filter: (
      <FilterChips
        label="Show"
        chips={[
          { value: "white", label: "White 98" },
          { value: "black", label: "Black 113" },
        ]}
        value="black"
        onChange={fn()}
      />
    ),
  },
};

export const FewGames: Story = {
  args: {
    bars: [
      createBar("1 e4", 1, 0, 1, { opens: false }),
      createBar("1 d4", 0, 1, 0, { opens: false }),
    ],
  },
};
