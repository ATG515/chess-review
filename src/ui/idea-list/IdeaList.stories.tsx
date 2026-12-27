import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { IdeaList } from "./IdeaList";

const meta = {
  title: "Openings/Idea list",
  component: IdeaList,
  args: {
    label: "Key squares and pieces",
    items: [
      {
        mark: "f7",
        title: "Black’s weakest point",
        text: "Only the king protects it until Black castles.",
      },
      {
        mark: "d4",
        title: "Your push",
        text: "With c3 behind it, d4 gives you a wide centre.",
      },
      {
        mark: { piece: "bishop", side: "white" },
        title: "The bishop on c4",
        text: "It looks at f7. Don’t let Black trade it.",
      },
    ],
    selected: 0,
    onSelect: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-popup">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof IdeaList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Your push/ }));
    await expect(args.onSelect).toHaveBeenCalledWith(1);
  },
};

export const Numbered: Story = {
  args: {
    label: "Your plan",
    items: [
      {
        title: "Bring the knight round",
        text: "It goes to f1 and g3, and looks at f5.",
      },
      { title: "Push d4", text: "Do it once the rook on e1 protects e4." },
    ],
  },
};
