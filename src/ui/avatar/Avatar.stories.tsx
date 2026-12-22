import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Avatar } from "./Avatar";

const meta = {
  title: "Basics/Avatar",
  component: Avatar,
  args: { name: "Magnus Carlsen", announced: true },
} satisfies Meta<typeof Avatar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const All: Story = {
  render: () => (
    <div className="flex flex-col gap-12">
      {["ATG_515", "Magnus Carlsen", "hikaru"].map((name) => (
        <div key={name} className="flex items-center gap-12">
          {(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
            <Avatar key={size} name={name} size={size} announced />
          ))}
        </div>
      ))}
    </div>
  ),
};
