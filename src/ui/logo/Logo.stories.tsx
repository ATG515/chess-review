import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Logo } from "./Logo";

const meta = {
  title: "Basics/Logo",
  component: Logo,
} satisfies Meta<typeof Logo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Menu: Story = {};
export const IconOnly: Story = { args: { layout: "icon" } };
export const Full: Story = { args: { layout: "full" } };
export const OnDark: Story = {
  args: { layout: "full", on: "dark" },
  decorators: [
    (Story) => (
      <div className="rounded-lg bg-ink p-24">
        <Story />
      </div>
    ),
  ],
};
