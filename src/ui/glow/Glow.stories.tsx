import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Glow } from "./Glow";

const meta = {
  title: "Basics/Glow",
  component: Glow,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="relative h-screen overflow-hidden bg-ink">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Glow>;
export default meta;

export const Default: StoryObj<typeof meta> = {};
