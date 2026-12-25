import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fireEvent, fn, userEvent } from "storybook/test";
import { ScreenshotPicker } from "./ScreenshotPicker";

const picture = (colour: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100" fill="${colour}"/></svg>`
  )}`;

const meta = {
  title: "Basics/Screenshot picker",
  component: ScreenshotPicker,
  args: {
    label: "Screenshots",
    screenshots: [],
    max: 3,
    onAdd: fn(),
    onRemove: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-field">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScreenshotPicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    const file = new File(["x"], "board.png", { type: "image/png" });
    const text = new File(["x"], "notes.txt", { type: "text/plain" });
    const clipboardData = new DataTransfer();
    clipboardData.items.add(file);
    clipboardData.items.add(text);
    fireEvent(
      document.body,
      new ClipboardEvent("paste", { clipboardData, bubbles: true })
    );
    await expect(args.onAdd).toHaveBeenCalledWith([file]);
    await expect(
      canvas.getByRole("button", { name: "Add a screenshot" })
    ).toBeEnabled();
  },
};

export const One: Story = {
  args: { screenshots: [{ id: "a", src: picture("#a9ad9b") }] },
  play: async ({ args, canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Remove screenshot 1" })
    );
    await expect(args.onRemove).toHaveBeenCalledWith("a");
  },
};

export const Full: Story = {
  args: {
    screenshots: [
      { id: "a", src: picture("#a9ad9b") },
      { id: "b", src: picture("#c6f432") },
      { id: "c", src: picture("#0e0f0c") },
    ],
  },
};

export const Error: Story = {
  args: { error: "We couldn’t read that picture. Try a PNG or JPG." },
};
