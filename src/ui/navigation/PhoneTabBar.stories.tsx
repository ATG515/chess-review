import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { PhoneTabBar } from "./PhoneTabBar";

const meta = {
  title: "Navigation/Phone tab bar",
  component: PhoneTabBar,
  args: {
    active: "home",
    account: { username: "ATG_515", site: "Chess.com" },
    accountItems: [{ label: "Sign out", icon: "log-out", onSelect: fn() }],
  },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PhoneTabBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = {};
export const Games: Story = { args: { active: "games" } };
export const Play: Story = { args: { active: "play" } };
