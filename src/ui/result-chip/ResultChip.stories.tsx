import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ResultChip } from "./ResultChip";

const meta = {
  title: "Chess/Result chip",
  component: ResultChip,
  args: { result: "win" },
} satisfies Meta<typeof ResultChip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Won: Story = {};
export const Lost: Story = { args: { result: "loss" } };
export const Draw: Story = { args: { result: "draw" } };
