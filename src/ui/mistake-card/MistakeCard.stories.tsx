import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MistakeCard } from "./MistakeCard";

const meta = {
  title: "Cards/Mistake card",
  component: MistakeCard,
  args: {
    title: "You were ahead",
    number: 2,
    of: 20,
    pickedFrom: 164,
    fen: "r1bqkb1r/pppp1ppp/5n2/4n3/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 5",
    side: "white",
    threat: { from: "f6", to: "e4", takes: true },
    text: "Nc3 lost your pawn to the knight.",
    source: "Move 4 against Anna",
    practise: { label: "Practise these 20", href: "/practice" },
    gameHref: "/games/chesscom%3A1?move=7",
    onPrevious: fn(),
    onNext: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof MistakeCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Next" }));
    await expect(args.onNext).toHaveBeenCalledOnce();
    await expect(
      canvas.getByRole("link", { name: "Practise these 20" })
    ).toHaveAttribute("href", "/practice");
  },
};

/** The first one has nothing before it. */
export const First: Story = {
  args: { number: 1 },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Previous" }));
    await expect(args.onPrevious).not.toHaveBeenCalled();
  },
};

/** No reply worth showing, so the move itself is marked. */
export const OnlyOne: Story = {
  args: {
    number: 1,
    of: 1,
    pickedFrom: undefined,
    threat: undefined,
    played: { from: "e2", to: "e4" },
    text: "e4 weakened your position.",
    practise: { label: "Practise this move", href: "/practice" },
  },
};
