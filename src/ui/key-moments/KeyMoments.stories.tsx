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
        parts: [
          {
            heading: "Why it was good",
            text: "After it, you are well ahead. The next best move, Bxe4, was clearly weaker.",
          },
          {
            heading: "What to learn",
            text: "When a piece has few squares left, see if you can take them away.",
          },
        ],
      },
      {
        id: 37,
        move: "19. Qg3",
        quality: "blunder",
        title: "You left your rook unguarded.",
        note: "Turning point",
        parts: [
          {
            heading: "What happened",
            text: "The best answer was Qxa1+. Black wins a rook. Black played it.",
          },
          {
            heading: "Better was Nd2",
            text: "Your queen stays and protects the rook.",
          },
          {
            heading: "What to learn",
            text: "Before you move a piece, see what it was protecting.",
          },
        ],
        action: { label: "Show me Nd2", onSelect: showBetter },
      },
      {
        id: 41,
        move: "21. Qc7",
        quality: "mistake",
        title: "You could have taken the pawn on e5 for free.",
        parts: [
          {
            heading: "What to learn",
            text: "Start each turn with the checks and captures you have.",
          },
        ],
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
