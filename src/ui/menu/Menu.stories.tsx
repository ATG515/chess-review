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
