import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "../button/Button";
import { ExplanationCard } from "./ExplanationCard";

const meta = {
  title: "Openings/Explanation card",
  component: ExplanationCard,
  args: {
    move: { label: "3…Bc5", side: "black" },
    first: "Black’s bishop",
    second: "eyes f2.",
    text: "It copies your idea. Nothing is attacked yet, so you have a free move to prepare the centre.",
    steady: true,
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-dialog">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof ExplanationCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Mistake: Story = {
  args: {
    move: { label: "4.Nxe5", side: "white" },
    tag: { label: "Mistake", tone: "amber" },
    first: "The e5 pawn",
    second: "was bait.",
    text: "Your knight stands alone on e5 and no longer guards g5.",
  },
};

export const OffTheLine: Story = {
  args: {
    move: { label: "4.O-O", side: "white" },
    tag: { label: "From the engine", icon: "engine", tone: "blue" },
    first: "Off the line,",
    second: "and still fine.",
    tone: "danger",
    text: "You castle to keep your king safe.",
  },
};

export const Reading: Story = {
  args: {
    move: undefined,
    steady: false,
    first: "Aim at f7,",
    second: "then take the centre.",
    text: "One of the oldest openings in chess.",
  },
};

export const WithButton: Story = {
  args: {
    children: <Button label="Go to this position" variant="primary" />,
  },
};
