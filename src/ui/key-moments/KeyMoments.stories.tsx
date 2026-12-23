import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { KeyMoments } from "./KeyMoments";

const showBetter = fn();

const meta = {
  title: "Chess/Key moments",
  component: KeyMoments,
  args: {
    onOpen: fn(),
    moments: [
      {
        id: 25,
        move: "13. fxe4",
        quality: "great",
        title: "You trap the knight.",
        text: "It left you well ahead. The next best move, Bxe4, was clearly weaker.",
      },
      {
        id: 37,
        move: "19. Qg3",
        quality: "blunder",
        title: "You left your rook unguarded.",
        note: "Turning point",
        text: "Black answered with Qxa1+, the best move. Black wins a rook. You went from well ahead to well behind.",
        better: {
          title: "Better was Nd2",
          text: "Your queen stays and protects the rook.",
        },
        action: { label: "Show me Nd2", onSelect: showBetter },
      },
      {
        id: 41,
        move: "21. Qc7",
        quality: "mistake",
        title: "You could have taken the pawn on e5 for free.",
        text: "Your chance of winning fell from 62% to 48%.",
        better: {
          title: "Better was Qxe5",
          text: "You win a pawn.",
        },
      },
    ],
  },
  render: function Render(args) {
    const [open, setOpen] = useState(args.open);
    return <KeyMoments {...args} open={open} onOpen={setOpen} />;
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof KeyMoments>;
export default meta;
type Story = StoryObj<typeof meta>;

/** One is open at a time, and pressing it again closes it. */
export const Closed: Story = {
  play: async ({ canvas }) => {
    const mistake = canvas.getByRole("button", { name: /19\. Qg3/ });
    const find = canvas.getByRole("button", { name: /13\. fxe4/ });
    await userEvent.click(mistake);
    await expect(mistake).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Show me Nd2" }));
    await expect(showBetter).toHaveBeenCalled();

    await userEvent.click(find);
    await expect(find).toHaveAttribute("aria-expanded", "true");
    await expect(mistake).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(find);
    await expect(find).toHaveAttribute("aria-expanded", "false");
  },
};
export const Open: Story = { args: { open: 37 } };
