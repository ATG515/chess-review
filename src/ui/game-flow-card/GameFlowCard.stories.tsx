import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { GameFlowCard, type GameFlowCardProps } from "./GameFlowCard";

const steps: GameFlowCardProps["steps"] = [
  {
    title: "After move 10",
    shortTitle: "Move 10",
    nodes: [
      { id: "better", label: "Better", games: 9, tone: "win" },
      { id: "level", label: "Level", games: 17, tone: "draw" },
      { id: "worse", label: "Worse", games: 4, tone: "loss" },
      {
        id: "over-early",
        label: "Over early",
        shortLabel: "Early",
        games: 1,
        tone: "none",
      },
    ],
  },
  {
    title: "Going into the endgame",
    shortTitle: "Endgame",
    nodes: [
      { id: "better", label: "Better", games: 10, tone: "win" },
      { id: "no-endgame", label: "No endgame", games: 9, tone: "none" },
      { id: "level", label: "Level", games: 4, tone: "draw" },
      { id: "worse", label: "Worse", games: 8, tone: "loss" },
    ],
  },
  {
    title: "Result",
    shortTitle: "Result",
    nodes: [
      { id: "win", label: "Won", games: 15, tone: "win" },
      { id: "draw", label: "Drew", games: 0, tone: "draw" },
      { id: "loss", label: "Lost", games: 16, tone: "loss" },
    ],
  },
];

const links: GameFlowCardProps["links"] = [
  [
    { from: "better", to: "better", games: 4 },
    { from: "better", to: "no-endgame", games: 3 },
    { from: "better", to: "worse", games: 2 },
    { from: "level", to: "better", games: 5 },
    { from: "level", to: "no-endgame", games: 4 },
    { from: "level", to: "level", games: 4 },
    { from: "level", to: "worse", games: 4 },
    { from: "worse", to: "better", games: 1 },
    { from: "worse", to: "no-endgame", games: 1 },
    { from: "worse", to: "worse", games: 2 },
    { from: "over-early", to: "no-endgame", games: 1 },
  ],
  [
    { from: "better", to: "win", games: 8 },
    { from: "better", to: "loss", games: 2 },
    { from: "no-endgame", to: "win", games: 6 },
    { from: "no-endgame", to: "loss", games: 3 },
    { from: "level", to: "win", games: 1 },
    { from: "level", to: "loss", games: 3 },
    { from: "worse", to: "loss", games: 8 },
  ],
];

const meta = {
  title: "Cards/Game flow card",
  component: GameFlowCard,
  args: {
    headline:
      "You leave the opening level or better in 26 of 30 games. The middlegame costs you 6 of them.",
    shortHeadline: "The middlegame costs you 6 of 26 good starts.",
    steps,
    links,
  },
  decorators: [
    (Story) => (
      <div style={{ width: "70rem", maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GameFlowCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Narrower and with shorter names below 1280 px. */
export const Default: Story = {};

export const WithDraws: Story = {
  args: {
    steps: [
      steps[0],
      steps[1],
      {
        ...steps[2],
        nodes: [
          { id: "win", label: "Won", games: 15, tone: "win" },
          { id: "draw", label: "Drew", games: 2, tone: "draw" },
          { id: "loss", label: "Lost", games: 14, tone: "loss" },
        ],
      },
    ],
    links: [
      links[0],
      [
        ...links[1].filter(({ from }) => from !== "level"),
        { from: "level", to: "win", games: 1 },
        { from: "level", to: "draw", games: 2 },
        { from: "level", to: "loss", games: 1 },
      ],
    ],
  },
};
