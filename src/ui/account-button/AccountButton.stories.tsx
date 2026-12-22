import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { AccountButton } from "./AccountButton";

const meta = {
  title: "Navigation/Account button",
  component: AccountButton,
  args: { account: "chesscom", onClick: fn() },
  decorators: [
    (Story) => (
      <div className="w-dialog">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AccountButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ChessCom: Story = { name: "Chess.com" };
export const Lichess: Story = { args: { account: "lichess" } };
export const Google: Story = { args: { account: "google" } };
