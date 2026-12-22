import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent } from "storybook/test";
import { StageCard } from "./StageCard";
import { StageList } from "./StageList";

const meta = {
  title: "Cards/Stage card",
  component: StageCard,
  args: {
    id: "opening",
    title: "Opening",
    blunders: 7,
    isWeakest: false,
    stats: {
      title: "Games won, by opening",
      rows: [
        { label: "Caro-Kann", detail: "as Black", value: "2 of 2" },
        { label: "Nimzowitsch-Larsen", detail: "as White", value: "2 of 2" },
        { label: "Scandinavian", detail: "as Black", value: "2 of 3" },
        { label: "Modern", detail: "as Black", value: "0 of 4" },
      ],
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: "22.625rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StageCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Black, for the one stage to work on. */
export const WorkHere: Story = {
  args: {
    id: "middlegame",
    title: "Middlegame",
    blunders: 25,
    isWeakest: true,
    stats: {
      title: "What went wrong",
      rows: [
        { label: "Left something to be taken", value: "12", share: 1 },
        { label: "Weakened your position", value: "5", share: 5 / 12 },
        { label: "Walked into a tactic", value: "4", share: 1 / 3 },
        { label: "Missed winning material", value: "4", share: 1 / 3 },
      ],
    },
  },
};

export const NothingToShow: Story = {
  args: {
    blunders: 0,
    stats: {
      title: "Games won, by opening",
      rows: [],
      empty: "You haven't played the same opening twice yet.",
    },
  },
};

/** For phones: the other stages, one line each. */
export const List: Story = {
  render: (args) => (
    <StageList
      stages={[args, { ...args, id: "endgame", title: "Endgame", blunders: 9 }]}
    />
  ),
  play: async ({ canvas }) => {
    const opening = canvas.getByRole("button", { name: /^Opening/ });
    await userEvent.click(opening);
    await expect(canvas.getByText("Caro-Kann")).toBeInTheDocument();
    await userEvent.click(opening);
    await expect(canvas.queryByText("Caro-Kann")).toBeNull();
  },
};
