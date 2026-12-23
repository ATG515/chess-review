import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Headline } from "./Headline";

const meta = {
  title: "Basics/Headline",
  component: Headline,
  args: { first: "What’s your", second: "username?" },
} satisfies Meta<typeof Headline>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Page: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1 })
    ).toHaveAccessibleName("What’s your username?");
  },
};

/** One line on a computer, two on a phone. */
export const Screen: Story = {
  args: {
    first: "You get winning positions.",
    second: "Now keep them.",
    size: "screen",
  },
};

export const Popup: Story = {
  args: {
    first: "Keep your progress",
    second: "on every device.",
    size: "popup",
  },
};

export const OnLime: Story = {
  args: { first: "See how you", second: "really play.", on: "signal" },
  decorators: [
    (Story) => (
      <div className="bg-signal p-32">
        <Story />
      </div>
    ),
  ],
};

export const OnBlack: Story = {
  args: {
    first: "Checking",
    second: "every move.",
    on: "ink",
    align: "center",
  },
  decorators: [
    (Story) => (
      <div className="bg-ink p-32">
        <Story />
      </div>
    ),
  ],
};

export const Panel: Story = {
  args: { first: "You left your rook", second: "unguarded.", size: "panel" },
};
export const PanelOneLine: Story = {
  args: { first: "Your only move.", second: undefined, size: "panel" },
};
