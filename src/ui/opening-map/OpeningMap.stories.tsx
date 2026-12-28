import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OpeningMap } from "./OpeningMap";

const meta = {
  title: "Openings/Opening map",
  component: OpeningMap,
  args: {
    columns: ["Black’s 3rd move", "You", "Black’s 4th move", "You"],
    nodes: [
      {
        id: "a",
        column: 0,
        row: 0.5,
        label: "3…Nf6",
        note: "Attacks e4",
        share: 32,
        state: "learnt",
      },
      {
        id: "b",
        from: "a",
        column: 1,
        row: 0.5,
        label: "4.d3",
        note: "Protects e4",
        weight: 32,
        state: "learnt",
      },
      {
        id: "c",
        from: "b",
        column: 2,
        row: 0,
        label: "4…Bc5",
        note: "Active, eyes f2",
        share: 41,
        state: "learnt",
      },
      {
        id: "d",
        from: "b",
        column: 2,
        row: 1,
        label: "4…h6",
        note: "Stops Ng5",
        share: 22,
        state: "fading",
      },
      {
        id: "i",
        from: "d",
        column: 3,
        row: 1,
        label: "5.O-O",
        note: "King safe first",
        state: "seen",
      },
      {
        id: "e",
        from: "c",
        column: 3,
        row: 0,
        label: "5.c3",
        note: "Prepares d4",
        state: "current",
      },
      {
        id: "f",
        column: 0,
        row: 2,
        label: "3…h6",
        note: "Stops Ng5",
        share: 19,
        state: "new",
        part: "1 of 3",
      },
      {
        id: "g",
        from: "f",
        column: 1,
        row: 2,
        label: "4.d4",
        note: "Opens the centre",
        state: "new",
        part: "1 of 3",
      },
      {
        id: "h",
        from: "g",
        column: 2,
        row: 2,
        note: "3 more replies",
        state: "new",
      },
    ],
    onSelect: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof OpeningMap>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /4…h6/ }));
    await expect(args.onSelect).toHaveBeenCalledWith("d");
    await expect(canvas.getAllByText("1 of 3 branches seen")).toHaveLength(2);
  },
};
