import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { OpeningBoards } from "./OpeningBoards";

const meta = {
  title: "Chess/Opening boards",
  component: OpeningBoards,
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup overflow-hidden p-32">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof OpeningBoards>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
