import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { CSSProperties } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { SIDEBAR } from "../app-shell/sidebarWidth";
import { AppSidebar } from "./AppSidebar";

const meta = {
  title: "Navigation/App sidebar",
  component: AppSidebar,
  parameters: { layout: "fullscreen" },
  args: {
    active: "home",
    account: { username: "ATG_515", site: "Chess.com" },
    onFeedback: fn(),
    accountItems: [
      { label: "Settings", icon: "settings", onSelect: fn() },
      { label: "Switch account", icon: "swap", onSelect: fn() },
      "divider",
      { label: "Sign out", icon: "log-out", onSelect: fn() },
    ],
  },
  decorators: [
    (Story) => (
      <div className="h-screen">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AppSidebar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Give feedback" })
    );
    await expect(args.onFeedback).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await userEvent.click(
      canvas.getByRole("button", { name: /^Account, ATG_515/ })
    );
    await expect(
      await screen.findByRole("menuitem", { name: "Sign out" })
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    );
  },
};

/** Closed by the player, on every screen. */
export const Collapsed: Story = {
  args: { collapsed: true, active: "play" },
  decorators: [
    (Story) => (
      <div
        className="h-full"
        style={{ "--sidebar-width": `${SIDEBAR.closed}px` } as CSSProperties}
      >
        <Story />
      </div>
    ),
  ],
};

/** Several chess accounts seen together. */
export const AllAccounts: Story = {
  args: {
    account: {
      username: "All accounts",
      site: "Chess.com, Lichess",
      avatar: "2",
    },
  },
};

export const SignedOut: Story = { args: { account: undefined } };
