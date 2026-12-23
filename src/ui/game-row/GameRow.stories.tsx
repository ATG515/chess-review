import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { GameRow, GameRowHeadings } from "./GameRow";

const meta = {
  title: "Chess/Game row",
  component: GameRow,
  parameters: { layout: "fullscreen" },
  args: {
    href: "/games/example",
    fen: "1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17",
    side: "white",
    result: "win",
    accuracy: 82.4,
    opponent: "PaulsFriend",
    opponentRating: 745,
    opening: "Philidor Defense",
    timeControl: "Blitz",
    moves: 17,
    when: "9:39 pm",
  },
  decorators: [
    (Story) => (
      <div className="bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", {
        name: "You won against PaulsFriend, 82% accuracy, Philidor Defense, Blitz, 17 moves, 9:39 pm",
      })
    ).toHaveAttribute("href", "/games/example");
  },
};

export const NotChecked: Story = {
  args: { accuracy: undefined, result: "loss", side: "black", onCheck: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Check" }));
    await expect(args.onCheck).toHaveBeenCalledOnce();
  },
};

/** A pasted game that the player only looks at. */
export const BetweenOthers: Story = {
  args: {
    result: undefined,
    accuracy: undefined,
    opponent: "Carlsen vs. Caruana",
    opponentRating: undefined,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: /^Carlsen vs. Caruana, Philidor/ })
    ).toBeVisible();
  },
};

export const Checking: Story = {
  args: {
    accuracy: undefined,
    result: "draw",
    checking: true,
    onCheck: () => {},
  },
};

export const AgainstTheComputer: Story = {
  args: {
    opponent: "Computer",
    opponentRating: 1040,
    isComputer: true,
    timeControl: "No clock",
  },
};

/** In a list with the games of several accounts. */
export const FromOneOfTheAccounts: Story = {
  args: { account: "Lichess" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: /played as Lichess$/ })
    ).toBeVisible();
  },
};

export const UnderHeadings: Story = {
  render: (args) => (
    <>
      <GameRowHeadings />
      <GameRow {...args} />
      <GameRow
        {...args}
        opponent="A_player_with_the_longest_name"
        opening="King’s Indian Attack, Double Fianchetto Variation"
        account="A_player_with_the_longest"
      />
    </>
  ),
};
