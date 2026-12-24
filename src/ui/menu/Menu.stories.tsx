import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { Button } from "../button/Button";
import { Menu } from "./Menu";

const copy = fn();

const meta = {
  title: "Basics/Menu",
  component: Menu,
  args: {
    trigger: <Button label="More" trailingIcon="chevron-down" />,
    items: [
      { label: "Copy PGN", icon: "copy", onSelect: copy },
      { label: "Flip board", icon: "flip", shortcut: "F", onSelect: fn() },
      { label: "Rapid", icon: "clock", selected: true, onSelect: fn() },
      "divider",
      {
        label: "Delete game",
        icon: "x-circle",
        tone: "danger",
        onSelect: fn(),
      },
    ],
  },
} satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    copy.mockClear();
    const trigger = canvas.getByRole("button", { name: "More" });
    await userEvent.click(trigger);
    await expect(await screen.findByRole("menu")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy PGN" }));
    await expect(copy).toHaveBeenCalledOnce();
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const Open: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "More" }));
    await expect(await screen.findByRole("menu")).toBeInTheDocument();
  },
};

/** More than fits, such as the months on Review games. */
export const Long: Story = {
  args: {
    trigger: <Button label="Month" trailingIcon="chevron-down" />,
    items: Array.from({ length: 40 }, (_, i) => ({
      label: `Month ${i + 1}`,
      onSelect: fn(),
    })),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Month" }));
    const menu = await screen.findByRole("menu");
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    await expect(menu.getBoundingClientRect().height).toBeLessThanOrEqual(
      window.innerHeight
    );
  },
};
