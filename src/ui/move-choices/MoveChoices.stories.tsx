import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MoveChoices } from "./MoveChoices";

const meta = {
  title: "Openings/Move choices",
  component: MoveChoices,
  args: {
    title: "Black’s moves",
    side: "black",
    moves: [
      {
        san: "Nf6",
        label: "3…Nf6",
        why: "Develops and attacks e4",
        share: 32,
        progress: "learnt",
      },
      {
        san: "Bc5",
        label: "3…Bc5",
        why: "Takes an active post and eyes f2",
        share: 29,
        progress: "seen",
      },
      {
        san: "h6",
        label: "3…h6",
        why: "Stops a knight on g5, but loses time",
        share: 19,
      },
    ],
    onPlay: fn(),
    onPoint: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof MoveChoices>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const row = canvas.getByRole("button", { name: /3…Bc5/ });
    await userEvent.hover(row);
    await expect(args.onPoint).toHaveBeenCalledWith("Bc5");
    await userEvent.click(row);
    await expect(args.onPlay).toHaveBeenCalledWith("Bc5");
  },
};

export const YourMoves: Story = {
  args: {
    title: "Your moves",
    side: "white",
    moves: [
      {
        san: "c3",
        label: "4.c3",
        why: "Gets ready to push d4",
        tag: "Main line",
        share: 24,
      },
      {
        san: "d3",
        label: "4.d3",
        why: "Protects e4 first. Slower, and just as sound",
        share: 25,
        isSideline: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: /4.d3.*Sideline/ })
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /4.c3.*Main line/ })
    ).toBeVisible();
  },
};

/** Off the line, every move is a sideline. */
export const OffTheLine: Story = {
  args: {
    moves: [
      {
        san: "Nf6",
        label: "4…Nf6",
        why: "Black’s knight joins the game",
        tag: "Best",
        isSideline: true,
      },
      {
        san: "d6",
        label: "4…d6",
        why: "Black opens a path for the bishop",
        isSideline: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Best")).toBeVisible();
    await expect(canvas.queryByText("Sideline")).toBeNull();
  },
};

export const Empty: Story = {
  args: { moves: [], empty: "Looking for the best moves" },
};
