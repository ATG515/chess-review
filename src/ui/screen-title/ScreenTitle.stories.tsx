import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ScreenTitle } from "./ScreenTitle";

const meta = {
  title: "Basics/Screen title",
  component: ScreenTitle,
  args: { first: "Pick a game", second: "to learn from" },
} satisfies Meta<typeof ScreenTitle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Medium: Story = {};
export const Large: Story = {
  args: {
    first: "All three found.",
    second: "Now in a real game.",
    size: "large",
  },
};
export const Centred: Story = {
  args: {
    first: "Openings are",
    second: "on the way.",
    size: "large",
    align: "center",
  },
};
