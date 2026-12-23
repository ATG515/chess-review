import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { ConditionsCard, type ConditionsCardProps } from "./ConditionsCard";

const PAIRS: ConditionsCardProps["pairs"] = [
  {
    id: "colour",
    isClear: false,
    rows: [
      { label: "As White", won: 7, games: 15 },
      { label: "As Black", won: 8, games: 16 },
    ],
  },
  {
    id: "time-of-day",
    isClear: true,
    rows: [
      { label: "Before 9 pm", won: 9, games: 14 },
      { label: "After 9 pm", won: 6, games: 17 },
    ],
  },
];

const meta = {
  title: "Cards/Conditions card",
  component: ConditionsCard,
  args: { headline: "You win more before 9 pm.", pairs: PAIRS },
  decorators: [
    (Story) => (
      <div style={{ width: "24rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ConditionsCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("9 of 14")).toBeVisible();
  },
};

export const NoDifference: Story = {
  args: {
    headline: "You win about as often in any setting.",
    pairs: PAIRS.map((pair) => ({ ...pair, isClear: false })),
  },
};
