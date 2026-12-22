import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { MOVE_QUALITIES } from "@/core";
import { ClassificationBadge } from "./ClassificationBadge";

const meta = {
  title: "Chess/Classification badge",
  component: ClassificationBadge,
  args: { quality: "blunder", size: "medium", announced: true },
} satisfies Meta<typeof ClassificationBadge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const All: Story = {
  render: () => (
    <div className="flex flex-col gap-12">
      {MOVE_QUALITIES.map((quality) => (
        <div key={quality} className="flex items-center gap-16">
          {(["small", "medium", "large", "chip"] as const).map((size) => (
            <ClassificationBadge key={size} quality={quality} size={size} />
          ))}
        </div>
      ))}
    </div>
  ),
};
