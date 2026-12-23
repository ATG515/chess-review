import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { BoardActions } from "./BoardActions";

const meta = {
  title: "Chess/Board actions",
  component: BoardActions,
  args: { wide: true },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BoardActions>;
export default meta;
type Story = StoryObj<typeof meta>;

export const One: Story = {
  args: { actions: [{ label: "Try the best move", onSelect: fn() }] },
};
/** A move that was practised before. */
export const Quiet: Story = {
  args: {
    actions: [{ label: "Practise again", onSelect: fn(), quiet: true }],
  },
};
export const Two: Story = {
  args: {
    actions: [
      { label: "Back to the game", onSelect: fn(), quiet: true },
      { label: "Show the best move", onSelect: fn() },
    ],
  },
  play: async ({ args, canvas }) => {
    const [back, show] = canvas.getAllByRole("button");
    await userEvent.click(show);
    await expect(args.actions?.[1].onSelect).toHaveBeenCalledOnce();
    await expect(args.actions?.[0].onSelect).not.toHaveBeenCalled();
    // Both fit on a phone, side by side.
    await expect(back.scrollWidth).toBeLessThanOrEqual(back.clientWidth);
    await expect(show.scrollWidth).toBeLessThanOrEqual(show.clientWidth);
  },
};
export const Note: Story = {
  args: { note: { text: "Book move", quality: "book" } },
};
