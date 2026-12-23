import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PracticeScore } from "./PracticeScore";

const meta = {
  title: "Chess/Practice score",
  component: PracticeScore,
  args: { firstTry: 9, laterTry: 5, notFound: 3 },
  parameters: { layout: "padded" },
} satisfies Meta<typeof PracticeScore>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AllFound: Story = {
  args: { firstTry: 7, laterTry: 0, notFound: 0 },
};
