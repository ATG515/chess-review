import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent, waitFor } from "storybook/test";
import { SearchField } from "./SearchField";

const meta = {
  title: "Basics/Search field",
  component: SearchField,
  args: {
    label: "Search opponent or opening",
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
    return (
      <>
        <SearchField {...args} value={value} onChange={setValue} />
        <output className="sr-only">{value}</output>
      </>
    );
  },
} satisfies Meta<typeof SearchField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const input = canvas.getByRole("textbox");
    await userEvent.keyboard("/");
    await expect(input).toHaveFocus();
    await userEvent.type(input, "Sicilian");
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent("Sicilian")
    );
    await userEvent.keyboard("{Escape}");
    await expect(input).toHaveValue("");
  },
};

export const Filled: Story = { args: { value: "Sicilian Najdorf" } };
