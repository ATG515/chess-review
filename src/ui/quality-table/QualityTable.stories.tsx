import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QualityTable } from "./QualityTable";

const meta = {
  title: "Chess/Quality table",
  component: QualityTable,
  args: {
    players: ["You", "sinafatai"],
    counts: [
      {
        great: 2,
        best: 6,
        excellent: 7,
        good: 1,
        book: 4,
        forced: 1,
        inaccuracy: 4,
        blunder: 1,
      },
      {
        best: 10,
        excellent: 6,
        good: 4,
        book: 3,
        inaccuracy: 1,
        mistake: 1,
        blunder: 1,
      },
    ],
  },
  decorators: [
    (Story) => (
      <div className="max-w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof QualityTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
