import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { PlayActions } from "./PlayActions";

const meta = {
  title: "Chess/Play actions",
  component: PlayActions,
  args: { canUndo: true, onUndo: fn(), onResign: fn(), onFlip: fn() },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlayActions>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await expect(args.onUndo).toHaveBeenCalledOnce();

    await userEvent.click(canvas.getByRole("button", { name: "Resign" }));
    await expect(
      canvas.getByRole("button", { name: "Keep playing" })
    ).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect(canvas.getByRole("button", { name: "Resign" })).toHaveFocus();
    await expect(args.onResign).not.toHaveBeenCalled();
  },
};

export const Resigning: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Resign" }));
    await expect(
      canvas.getByRole("group", { name: "Resign this game?" })
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Resign" }));
    await expect(args.onResign).toHaveBeenCalledOnce();
  },
};

export const ComputerThinking: Story = { args: { canUndo: false } };

export const Phone: Story = {
  args: { fullWidth: true },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
};
