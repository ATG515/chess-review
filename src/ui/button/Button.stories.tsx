import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";
import { Button } from "./Button";

const meta = {
  title: "Basics/Button",
  component: Button,
  args: { label: "Analyze game", variant: "primary", onClick: fn() },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button", { name: "Analyze game" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};

const VARIANTS = ["primary", "ink", "secondary", "ghost", "danger"] as const;
const SIZES = ["huge", "large", "medium", "small"] as const;

/** Every variant and size. A real page has one Primary. */
export const All: Story = {
  render: (args) => (
    <div className="flex flex-col gap-16">
      {SIZES.map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-12">
          {VARIANTS.map((variant) => (
            <Button key={variant} {...args} variant={variant} size={size} />
          ))}
        </div>
      ))}
    </div>
  ),
};

export const WithIcons: Story = {
  args: { label: "Try again", leadingIcon: "refresh" },
};

export const Disabled: Story = { args: { disabled: true } };

/** Same width as before, so nothing around it moves. */
export const Loading: Story = {
  args: { loading: true },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const AsLink: Story = {
  args: { label: "See all games", variant: "secondary", href: "/games" },
};
