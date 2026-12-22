import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { UnfinishedGame } from "./UnfinishedGame";

const meta = {
  title: "Chess/Unfinished game",
  component: UnfinishedGame,
  args: { detail: "Computer 1040, move 12", onResume: fn() },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof UnfinishedGame>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Resume" }));
    await expect(args.onResume).toHaveBeenCalledOnce();
  },
};
