import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { Tabs } from "./Tabs";

const meta = {
  title: "Basics/Tabs",
  component: Tabs,
  args: {
    label: "Time control",
    value: "all",
    onChange: () => {},
    tabs: [
      { value: "all", label: "All", count: 41 },
      { value: "rapid", label: "Rapid", count: 31 },
      { value: "blitz", label: "Blitz", count: 6 },
      { value: "bullet", label: "Bullet" },
    ],
  },
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return (
      <Tabs {...args} value={value} onChange={setValue}>
        <p className="type-body-m text-secondary">The games for this tab.</p>
      </Tabs>
    );
  },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /Rapid/ }));
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("tab", { name: /Blitz/ })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await userEvent.keyboard("{Home}");
    await expect(canvas.getByRole("tab", { name: /All/ })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  },
};

/** Next to a board, where the arrow keys step through the moves. */
export const BesideABoard: Story = {
  args: {
    label: "Review",
    fullWidth: true,
    keepArrowKeys: false,
    value: "overview",
    tabs: [
      { value: "overview", label: "Overview" },
      { value: "analysis", label: "Analysis" },
    ],
  },
  play: async ({ canvas }) => {
    const overview = canvas.getByRole("tab", { name: "Overview" });
    const analysis = canvas.getByRole("tab", { name: "Analysis" });
    await userEvent.click(overview);
    await userEvent.tab();
    await expect(analysis).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(analysis).toHaveAttribute("aria-selected", "true");
    // The panel never takes the focus, by mouse or by key.
    const panel = canvas.getByRole("tabpanel");
    await userEvent.click(panel);
    await expect(panel).not.toHaveFocus();
    await expect(panel).not.toHaveAttribute("tabindex");
  },
};

export const FullWidth: Story = {
  args: {
    label: "Review",
    fullWidth: true,
    value: "overview",
    tabs: [
      { value: "overview", label: "Overview" },
      { value: "analysis", label: "Analysis" },
    ],
  },
};
