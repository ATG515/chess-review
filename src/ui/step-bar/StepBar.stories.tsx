import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StepBar } from "./StepBar";

const meta = {
  title: "Basics/Step bar",
  component: StepBar,
  args: {
    label: "Moves to practise",
    steps: ["current", "waiting", "waiting"],
  },
  decorators: [
    (Story) => (
      <div className="w-sidebar-expanded">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StepBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Start: Story = {};
export const OneDone: Story = {
  args: { steps: ["done", "current", "waiting"] },
};
export const AllDone: Story = { args: { steps: ["done", "done", "done"] } };
