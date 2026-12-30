import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { StepBar } from "./StepBar";

const meta = {
  title: "Basics/Step bar",
  component: StepBar,
  args: {
    label: "Moves to practise",
    step: 1,
    total: 3,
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
export const Halfway: Story = { args: { step: 6, total: 17 } };
export const LastStep: Story = { args: { step: 3 } };
