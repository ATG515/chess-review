import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Tag } from "./Tag";

const meta = {
  title: "Basics/Tag",
  component: Tag,
  args: { label: "Blitz" },
} satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const TONES = [
  "neutral",
  "lime",
  "green",
  "amber",
  "coral",
  "blue",
  "ink",
] as const;

export const All: Story = {
  render: (args) => (
    <div className="flex flex-col gap-12">
      {(["small", "medium"] as const).map((size) => (
        <div key={size} className="flex gap-8">
          {TONES.map((tone) => (
            <Tag key={tone} {...args} tone={tone} size={size} />
          ))}
        </div>
      ))}
    </div>
  ),
};
