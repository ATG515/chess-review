import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { AppShell } from "./AppShell";

const meta = {
  title: "Navigation/App shell",
  component: AppShell,
  parameters: { layout: "fullscreen" },
  args: {
    title: "Home",
    active: "home",
    account: { username: "ATG_515", site: "Chess.com" },
    accountItems: [{ label: "Sign out", icon: "log-out", onSelect: fn() }],
    children: <h1 className="type-h1 text-primary">The screen goes here</h1>,
  },
} satisfies Meta<typeof AppShell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Collapsed: Story = { args: { collapsed: true, active: "play" } };
