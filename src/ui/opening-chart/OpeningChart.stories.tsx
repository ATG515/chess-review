import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { type OpeningBar, OpeningChart } from "./OpeningChart";

const createBar = (
  id: string,
  ahead: number,
  level: number,
  behind: number,
  change: Partial<OpeningBar> = {}
): OpeningBar => ({
  id,
  label: id,
  games: ahead + level + behind,
  ahead,
  level,
  behind,
  opens: true,
  ...change,
});

const TOP = { id: "", label: "All first moves" };
const FIRST_MOVES = [
  createBar("1…d5", 6, 8, 9),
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
  title: "Cards/Opening chart",
  component: OpeningChart,
  args: { trail: [TOP], bars: FIRST_MOVES, onSelect: fn() },
  decorators: [
    (Story) => (
      <div className="w-full max-w-settings bg-surface p-24">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof OpeningChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Example(args) {
    const [open, setOpen] = useState("");
    return (
      <OpeningChart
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

export const FewGames: Story = {
  args: {
    bars: [
      createBar("1 e4", 1, 0, 1, { opens: false }),
      createBar("1 d4", 0, 1, 0, { opens: false }),
    ],
  },
};
