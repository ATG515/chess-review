import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";
import { TextField } from "./TextField";

const meta = {
  title: "Basics/Text field",
  component: TextField,
  args: {
    label: "Lichess username",
    placeholder: "e.g. DrNykterstein",
    helper: "We only read public games.",
    leadingIcon: "user",
    value: "",
    onChange: () => {},
  },
  decorators: [
    (Story) => (
      <div className="w-field">
        <Story />
      </div>
    ),
  ],
  render: function Example(args) {
    const [value, setValue] = useState(args.value);
    return <TextField {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole("textbox", { name: "Lichess username" });
    await userEvent.type(input, "magnuscarlsen");
    await expect(input).toHaveValue("magnuscarlsen");
    await expect(input).toHaveAccessibleDescription(
      "We only read public games."
    );
  },
};

export const Filled: Story = { args: { value: "magnuscarlsen" } };

export const Error: Story = {
  args: {
    value: "magnus_c!",
    error: "Usernames have only letters, numbers, - and _.",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox")).toHaveAccessibleDescription(
      /only letters/
    );
  },
};

export const Disabled: Story = { args: { disabled: true } };

/** Room for a pasted game. */
export const LongText: Story = {
  args: {
    label: "Moves",
    placeholder: "1. e4 e5 2. Nf3 Nc6",
    helper: undefined,
    leadingIcon: undefined,
    rows: 6,
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole("textbox", { name: "Moves" });
    await userEvent.type(input, "1. e4 e5{enter}2. Nf3");
    await expect(input).toHaveValue("1. e4 e5\n2. Nf3");
  },
};

/** Only where the page already says what to type. */
export const HiddenLabel: Story = {
  args: { showLabel: false, helper: undefined },
};
