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
    actions: [{ label: "Try the best move", onSelect: fn() }],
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
  args: {
    actions: [{ label: "Practise again", onSelect: fn(), quiet: true }],
  },
};
/** The main button keeps its place at the end. */
export const Two: Story = {
  args: {
    actions: [
      { label: "Back to the game", onSelect: fn(), quiet: true },
      { label: "Show the best move", onSelect: fn() },
    ],
  },
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("toolbar");
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
  },
};
/** On a small laptop the lesser button gets a shorter label. */
export const TwoInLittleRoom: Story = {
  args: {
    actions: [
      { label: "Back to the game", short: "Back", onSelect: fn(), quiet: true },
      { label: "Show the best move", onSelect: fn() },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: 392 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("toolbar");
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    await expect(canvas.getByRole("button", { name: "Back" })).toBeVisible();
  },
};
export const Note: Story = {
  args: { actions: undefined, note: { text: "Book move", quality: "book" } },
};
/** A move with nothing better to find still takes feedback on its name. */
export const NoteAndButton: Story = {
  args: {
    actions: [{ label: "Wrong label?", onSelect: fn(), quiet: true }],
    note: { text: "Excellent move", quality: "excellent" },
  },
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("toolbar");
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    await expect(canvas.getByText("Excellent move")).toBeVisible();
  },
};
export const FeedbackInLittleRoom: Story = {
  args: {
    actions: [
      { label: "Wrong label?", short: "Wrong?", onSelect: fn(), quiet: true },
      { label: "Try the best move", onSelect: fn() },
    ],
  },
  decorators: TwoInLittleRoom.decorators,
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("toolbar");
    // The position goes at 436, so just above it is the tightest fit.
    for (const width of [392, 440, 480, 575]) {
      bar.style.width = `${width}px`;
      await expect(bar.scrollWidth, `${width}`).toBeLessThanOrEqual(
        bar.clientWidth
      );
    }
  },
};
/** On a phone of 360 px. */
export const Narrow: Story = {
  args: {
    narrow: true,
    actions: [
      {
        label: "Take the move back",
        short: "Take it back",
        onSelect: fn(),
      },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: 328 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("toolbar");
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    await expect(canvas.queryByRole("button", { name: /Turn/ })).toBeNull();
  },
};
export const Start: Story = {
  args: {
    position: "Start",
    atStart: true,
    actions: undefined,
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
