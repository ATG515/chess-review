import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { IconButton } from "../icon-button/IconButton";
import { BoardHeader } from "./BoardHeader";

const meta = {
  title: "Chess/Board header",
  component: BoardHeader,
  args: {
    title: "You vs. sinafatai",
    subtitle: "Rapid · Giuoco Pianissimo · Lost",
    shortSubtitle: "Rapid · Lost",
    backLabel: "Back to Review games",
    onBack: fn(),
    actions: <IconButton icon="more" label="More" />,
  },
} satisfies Meta<typeof BoardHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const TitleOnly: Story = {
  args: { subtitle: undefined, actions: undefined },
};
