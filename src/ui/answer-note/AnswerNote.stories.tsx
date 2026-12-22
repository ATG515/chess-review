import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AnswerNote } from "./AnswerNote";

const meta = {
  title: "Chess/Answer note",
  component: AnswerNote,
  args: {
    title: "Hint",
    body: "Which piece can move without leaving a1 unprotected?",
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AnswerNote>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Hint: Story = {};
export const Right: Story = {
  args: {
    state: "right",
    title: "You found it",
    body: "The queen stays home.",
  },
};
export const TryAgain: Story = {
  args: {
    state: "again",
    title: "Not the best yet",
    body: "Black can take on f3 and open up your king.",
  },
};
