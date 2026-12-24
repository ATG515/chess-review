import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import {
  MistakeCard,
  type MistakeCardProps,
} from "../mistake-card/MistakeCard";
import { AllClearCard } from "./AllClearCard";

const meta = {
  title: "Cards/All clear card",
  component: AllClearCard,
  args: {
    title: "2 Nf3",
    note: "1 game",
    isGood: true,
    board: {
      fen: "rnb1kbnr/ppp1pppp/8/3q4/8/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 4",
      side: "black",
      played: { from: "d8", to: "d5" },
    },
    headline: { first: "You were ahead", second: "after move 10." },
    text: "A good start. Play it again when you can.",
    next: { label: "See bad starts", onSelect: fn() },
    gameHref: "/games/chesscom%3A1?move=20",
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-phone">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: "padded" },
} satisfies Meta<typeof AllClearCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "See bad starts" })
    );
    await expect(args.next?.onSelect).toHaveBeenCalledOnce();
    await expect(
      canvas.getByRole("link", { name: "See the game" })
    ).toHaveAttribute("href", "/games/chesscom%3A1?move=20");
  },
};

/** Several games, so there is no single one to open. */
export const ManyGames: Story = {
  args: {
    title: "Scandinavian",
    note: "5 games",
    headline: { first: "Never behind", second: "after move 10." },
    text: "You were ahead in 3 games and level in 2.",
    gameHref: undefined,
  },
};

/** Not good news, so there is no check. */
export const NothingToShow: Story = {
  args: {
    title: "You were ahead",
    note: "2 blunders",
    isGood: false,
    board: undefined,
    headline: { first: "Nothing to practise", second: "from here." },
    text: "No better move is known for these positions.",
    next: { label: "See other blunders", onSelect: fn() },
    gameHref: undefined,
  },
};

/** Nowhere else to go either. */
export const NoWayOn: Story = {
  args: { next: undefined, gameHref: undefined },
};

const mistake: MistakeCardProps = {
  title: "Behind in Queen’s Pawn",
  number: 1,
  of: 20,
  fen: "r1bqkb1r/pppp1ppp/5n2/4n3/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 5",
  side: "white",
  text: "Nc3 weakened your position.",
  source: "Move 4 against Anna",
  practise: { label: "Practise these 20", href: "/practice" },
  gameHref: "/games/chesscom%3A1?move=7",
  onPrevious: fn(),
  onNext: fn(),
};

/** On a small phone, where two buttons need two rows. */
export const AsHighAsMistakeCard: Story = {
  globals: { viewport: { value: "mobile2" } },
  args: ManyGames.args,
  render: (args) => (
    <div className="flex max-w-field flex-col gap-16">
      <div>
        <AllClearCard {...args} />
      </div>
      <div>
        <MistakeCard {...mistake} />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const [clear, other] = canvas
      .getAllByRole("region")
      .map((card) => card.getBoundingClientRect().height);
    await expect(clear).toBe(other);
  },
};
