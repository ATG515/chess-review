import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { CapturedPieces } from "./CapturedPieces";

const meta = {
  title: "Chess/Captured pieces",
  component: CapturedPieces,
  args: {
    fen: "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19",
    side: "white",
  },
} satisfies Meta<typeof CapturedPieces>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Ahead: Story = {};
export const Behind: Story = { args: { side: "black" } };
