import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Kbd } from "./Kbd";

const meta = {
  title: "Basics/Kbd",
  component: Kbd,
  args: { label: "F" },
} satisfies Meta<typeof Kbd>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Dark: Story = { args: { tone: "dark", label: "Esc" } };
