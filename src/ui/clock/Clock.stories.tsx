import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Clock } from "./Clock";

const meta = {
  title: "Chess/Clock",
  component: Clock,
  args: { seconds: 394, label: "Your clock" },
} satisfies Meta<typeof Clock>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const Active: Story = { args: { state: "active" } };
export const Low: Story = { args: { state: "active", seconds: 7.4 } };
export const Large: Story = { args: { state: "active", size: "large" } };
export const OverAnHour: Story = { args: { seconds: 5025 } };
