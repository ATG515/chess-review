import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { IconButton } from "./IconButton";

const meta = {
  title: "Basics/Icon button",
  component: IconButton,
  args: { icon: "flip", label: "Flip board", shortcut: "F", onClick: fn() },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: "Flip board" })
    ).toHaveFocus();
    // The name shows as soon as the keyboard lands on it.
    await expect(await screen.findByText("Flip board")).toBeInTheDocument();
  },
};

export const All: Story = {
  render: (args) => (
    <div className="flex flex-col gap-16">
      {(["large", "medium", "small"] as const).map((size) => (
        <div key={size} className="flex items-center gap-12">
          {(["primary", "ink", "secondary", "ghost"] as const).map(
            (variant) => (
              <IconButton
                key={variant}
                {...args}
                variant={variant}
                size={size}
              />
            )
          )}
        </div>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  args: { icon: "chevron-right", label: "Next move", disabled: true },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const AsLink: Story = {
  args: { icon: "chevron-right", label: "See all", href: "/games" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/games"
    );
  },
};
