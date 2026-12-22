import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { Button } from "../button/Button";
import { SaveProgressCard } from "./SaveProgressCard";
import { SaveProgressDialog } from "./SaveProgressDialog";

const meta = {
  title: "Cards/Save progress",
  component: SaveProgressCard,
  args: { onContinue: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <div className="w-field">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SaveProgressCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Card: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Continue with Google" })
    );
    await expect(args.onContinue).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

export const SignInRanOut: Story = {
  args: { title: "Log in again to keep saving" },
};

export const Popup: Story = {
  render: function Example({ onContinue }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button label="Open" onClick={() => setOpen(true)} />
        <SaveProgressDialog
          open={open}
          onContinue={onContinue}
          onClose={() => setOpen(false)}
        />
      </>
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open" }));
    await expect(await screen.findByRole("dialog")).toHaveAccessibleName(
      "Keep your progress on every device."
    );
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  },
};

export const PopupOpen: Story = {
  render: () => (
    <SaveProgressDialog open onContinue={() => {}} onClose={() => {}} />
  ),
};
