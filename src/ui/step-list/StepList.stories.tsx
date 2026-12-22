import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { StepList } from "./StepList";

const meta = {
  title: "Basics/Step list",
  component: StepList,
  args: {
    steps: [
      { label: "Found your account", state: "done", value: "ATG_515" },
      { label: "Collected your games", state: "done", value: "37" },
      { label: "Checking every move", state: "active", value: "24 of 37" },
      { label: "Finding where your games turn", state: "waiting" },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-phone bg-ink p-16">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StepList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const steps = canvas.getAllByRole("listitem");
    await expect(steps).toHaveLength(4);
    await expect(steps[2]).toHaveAttribute("aria-current", "step");
    await expect(steps[2]).toHaveTextContent(
      "Now: Checking every move24 of 37"
    );
  },
};
