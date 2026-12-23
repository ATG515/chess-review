import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { BoardControlBar } from "./BoardControlBar";

const meta = {
  title: "Chess/Board control bar",
  component: BoardControlBar,
  args: {
    position: "19. Qg3",
    atStart: false,
    atEnd: false,
    onFirst: fn(),
    onPrevious: fn(),
    onNext: fn(),
    onLast: fn(),
    onCopy: fn(),
    onFlip: fn(),
    action: { label: "Try the best move", onSelect: fn() },
  },
  decorators: [
    (Story) => (
      <div className="w-board">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BoardControlBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Try: Story = {};
/** A move that was practised before. */
export const Again: Story = {
  args: { action: { label: "Practise again", onSelect: fn(), done: true } },
};
export const Note: Story = {
  args: { action: undefined, note: { text: "Book move", quality: "book" } },
};
export const Start: Story = {
  args: {
    position: "Start",
    atStart: true,
    action: undefined,
    note: { text: "Analysing" },
  },
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Previous move" })
    );
    await expect(args.onPrevious).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Next move" }));
    await expect(args.onNext).toHaveBeenCalled();
  },
};
