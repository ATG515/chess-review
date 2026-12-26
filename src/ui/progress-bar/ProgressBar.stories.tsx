import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ProgressBar } from "./ProgressBar";

const meta = {
  title: "Feedback/Progress bar",
  component: ProgressBar,
  args: { value: 55, label: "Checking your game" },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProgressBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Cut where something happens on the way. The parts can differ in width. */
export const WithMarks: Story = { args: { marks: [20, 40, 60, 80] } };
export const Done: Story = { args: { value: 100 } };
