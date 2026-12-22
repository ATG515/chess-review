import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";
import { Button } from "../button/Button";
import { showToast, ToastProvider } from "./Toast";

const meta = {
  title: "Basics/Toast",
  component: ToastProvider,
  args: { children: null },
  render: () => (
    <ToastProvider>
      <div className="flex gap-8">
        <Button
          label="Copy PGN"
          onClick={() => showToast({ message: "PGN copied" })}
        />
        <Button
          label="Import games"
          onClick={() =>
            showToast({
              message: "12 games imported",
              tone: "success",
              action: { label: "View", onSelect: () => {} },
            })
          }
        />
        <Button
          label="Fail"
          onClick={() =>
            showToast({
              message: "Couldn't reach Lichess. Try again.",
              tone: "error",
            })
          }
        />
      </div>
    </ToastProvider>
  ),
} satisfies Meta<typeof ToastProvider>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Import games" }));
    await expect(
      await screen.findByText("12 games imported")
    ).toBeInTheDocument();
    await expect(
      screen.getByRole("button", { name: "View" })
    ).toBeInTheDocument();
  },
};
