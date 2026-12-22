import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";
import { Tooltip } from "./Tooltip";

const meta = {
  title: "Basics/Tooltip",
  component: Tooltip,
  args: {
    label: "Flip board",
    shortcut: "F",
    children: <button type="button">Hover me</button>,
  },
} satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Tooltip {...args}>
      <button type="button" className="rounded-md p-8 type-label-m focus-ring">
        Point at me
      </button>
    </Tooltip>
  ),
  play: async () => {
    await userEvent.tab();
    await expect(await screen.findByText("Flip board")).toBeInTheDocument();
  },
};
