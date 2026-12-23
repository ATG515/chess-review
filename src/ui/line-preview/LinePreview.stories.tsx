import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { LinePreview } from "./LinePreview";

const meta = {
  title: "Chess/Line preview",
  component: LinePreview,
  args: {
    fen: "r5k1/ppp2pp1/3p1q1p/P2P4/6b1/3B1NQ1/P1P3PP/R5K1 b - - 1 19",
    from: "e1",
    to: "g3",
    move: "19. Qg3",
    anchor: { left: 24, top: 24, bottom: 48 },
  },
} satisfies Meta<typeof LinePreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const BlackAtTheBottom: Story = { args: { orientation: "black" } };
