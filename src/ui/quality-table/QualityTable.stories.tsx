import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
} from "storybook/test";
import { QualityTable } from "./QualityTable";

const meta = {
  title: "Chess/Quality table",
  component: QualityTable,
  args: {
    players: ["You", "sinafatai"],
    moves: [
      {
        great: [31, 45],
        best: [9, 13, 17, 23, 37, 41],
        excellent: [11, 15, 19, 27, 29, 33, 47],
        good: [21],
        book: [1, 3, 5, 7],
        forced: [39],
        inaccuracy: [25, 35, 43, 49],
        blunder: [51],
      },
      {
        best: [8, 12, 14, 18, 22, 26, 30, 36, 40, 44],
        excellent: [10, 16, 20, 28, 34, 42],
        good: [24, 32, 38, 46],
        book: [2, 4, 6],
        inaccuracy: [48],
        mistake: [50],
        blunder: [52],
      },
    ],
    onSelect: fn(),
  },
  render: function Example(args) {
    const [current, setCurrent] = useState(args.current);
    return (
      <>
        <QualityTable
          {...args}
          current={current}
          onSelect={(move) => {
            args.onSelect(move);
            setCurrent(move);
          }}
        />
        <button type="button" onClick={() => setCurrent(20)}>
          Move the board
        </button>
      </>
    );
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof QualityTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Each press goes to the next move of that kind, and round again. */
export const StepThrough: Story = {
  play: async ({ args, canvas }) => {
    const press = (name: string) =>
      userEvent.click(canvas.getByRole("button", { name }));
    await press("Great, You: 2");
    await expect(args.onSelect).toHaveBeenLastCalledWith(31);
    await press("Great, You: 1/2");
    await expect(args.onSelect).toHaveBeenLastCalledWith(45);
    await press("Great, You: 2/2");
    await expect(args.onSelect).toHaveBeenLastCalledWith(31);

    // Each player has their own moves.
    await press("Best, sinafatai: 10");
    await expect(args.onSelect).toHaveBeenLastCalledWith(8);
    await press("Best, sinafatai: 1/10");
    await expect(args.onSelect).toHaveBeenLastCalledWith(12);

    // After the board has gone elsewhere, it starts from the first again.
    await press("Move the board");
    await press("Best, sinafatai: 10");
    await expect(args.onSelect).toHaveBeenLastCalledWith(8);
  },
};

/** A click anywhere else lets go of the number and leaves the board alone. */
export const LetGo: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Great, You: 2" })
    );
    await canvas.findByRole("button", { name: "Great, You: 1/2" });
    await userEvent.click(canvas.getByText("Moves"));
    await canvas.findByRole("button", { name: "Great, You: 2" });
    await expect(args.onSelect).toHaveBeenCalledTimes(1);
  },
};

/** Touch screens have no hover, so a tap on an icon names it. */
export const NameOnTap: Story = {
  play: async ({ args, canvas }) => {
    const tap = (target: Element) =>
      userEvent.pointer({ keys: "[TouchA]", target });
    const inaccuracy = canvas.getByRole("button", { name: "Inaccuracy" });
    await tap(inaccuracy);
    await screen.findByText("Inaccuracy");
    // A phone sends mouse events after a tap. They don't take the name away.
    await fireEvent.mouseLeave(inaccuracy);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(await screen.findByText("Inaccuracy")).toBeVisible();
    await tap(canvas.getByRole("button", { name: "Blunder" }));
    await expect(await screen.findByText("Blunder")).toBeVisible();
    await waitFor(() => expect(screen.queryByText("Inaccuracy")).toBeNull());
    await tap(canvas.getByText("Moves"));
    await waitFor(() => expect(screen.queryByText("Blunder")).toBeNull());
    await expect(args.onSelect).not.toHaveBeenCalled();
  },
};
