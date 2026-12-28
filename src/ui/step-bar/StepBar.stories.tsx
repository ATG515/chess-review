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
/** Bars get thinner, so that a big set still fits a phone. */
export const ManySteps: Story = {
  args: {
    steps: Array.from({ length: 17 }, (_, index) =>
      index < 5 ? "done" : index === 5 ? "current" : "waiting"
    ),
  },
};
export const AllDone: Story = { args: { steps: ["done", "done", "done"] } };
export const SeenAndLearnt: Story = {
  args: {
    label: "Lines learnt",
    steps: ["learnt", "seen", "seen", "waiting"],
  },
};
