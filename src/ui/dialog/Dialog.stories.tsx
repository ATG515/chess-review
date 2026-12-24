import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, screen, userEvent, waitFor } from "storybook/test";
import { Button } from "../button/Button";
import { Dialog } from "./Dialog";

const meta = {
  title: "Basics/Dialog",
  component: Dialog,
  args: {
    open: false,
    onClose: () => {},
    title: "Import from Lichess",
    body: "We'll fetch your last 50 rated games and look for the moments that decided them.",
    confirm: { label: "Import games", onSelect: () => {} },
  },
  render: function Example(args) {
    const [open, setOpen] = useState(args.open);
    return (
      <>
        <Button label="Open" onClick={() => setOpen(true)} />
        <Dialog {...args} open={open} onClose={() => setOpen(false)} />
      </>
    );
  },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const open = canvas.getByRole("button", { name: "Open" });
    await userEvent.click(open);
    await expect(await screen.findByRole("dialog")).toHaveAccessibleName(
      "Import from Lichess"
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    await expect(open).toHaveFocus();
  },
};

export const Destructive: Story = {
  args: {
    open: true,
    type: "destructive",
    title: "Resign this game?",
    body: "The computer wins, and the game is saved to Review games.",
    confirm: { label: "Resign", onSelect: () => {} },
  },
};
