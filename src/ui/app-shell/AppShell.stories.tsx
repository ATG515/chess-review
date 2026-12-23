import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { AppShell } from "./AppShell";
import { DEFAULT_SIDEBAR } from "./sidebarWidth";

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

/** The sidebar starts closed, so the board gets the room. */
export const WithBoard: Story = { args: { board: true, active: "play" } };

/** Drag the edge, or use the keyboard on it. Pulled in far enough, it snaps shut. */
export const ChangeWidth: Story = {
  render: function Example(args) {
    const [sidebar, setSidebar] = useState(DEFAULT_SIDEBAR);
    return (
      <AppShell {...args} sidebar={sidebar} onSidebarChange={setSidebar} />
    );
  },
  play: async ({ canvas }) => {
    const edge = canvas.queryByRole("separator");
    // Phones have the tab bar instead.
    if (!edge) return;
    const nav = canvas.getByRole("navigation");
    const isWide = (width: number) =>
      waitFor(() =>
        expect(nav.getBoundingClientRect().width).toBeCloseTo(width, 0)
      );

    edge.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(edge).toHaveAttribute("aria-valuenow", "256");
    await isWide(256);
    await userEvent.keyboard("{Enter}");
    await expect(edge).toHaveAttribute("aria-valuetext", "Closed");
    await isWide(72);
    await userEvent.keyboard("{Enter}");
    await isWide(256);

    await userEvent.dblClick(edge);
    await isWide(72);
    await userEvent.dblClick(edge);
    await isWide(256);
  },
};
