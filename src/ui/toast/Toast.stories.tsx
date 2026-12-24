import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, screen, userEvent } from "storybook/test";
import { Button } from "../button/Button";
import { showProgress, showToast, ToastProvider } from "./Toast";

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

/** The same message says what is happening, and then what came of it. */
export const Progress: Story = {
  render: () => {
    let finish = () => {};
    return (
      <ToastProvider>
        <div className="flex gap-8">
          <Button
            label="Get new games"
            onClick={() => {
              const progress = showProgress("Asking Chess.com for new games…");
              finish = () =>
                progress.finish({ message: "1 new game", tone: "success" });
            }}
          />
          <Button label="Finish" onClick={() => finish()} />
        </div>
      </ToastProvider>
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Get new games" })
    );
    await expect(
      await screen.findByText("Asking Chess.com for new games…")
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Finish" }));
    await expect(await screen.findByText("1 new game")).toBeInTheDocument();
    await expect(
      screen.queryByText("Asking Chess.com for new games…")
    ).not.toBeInTheDocument();
  },
};
