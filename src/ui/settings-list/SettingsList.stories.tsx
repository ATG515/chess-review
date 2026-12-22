import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";
import { Button } from "../button/Button";
import { SettingsRow, SettingsSection } from "./SettingsList";

const meta = {
  title: "Cards/Settings list",
  component: SettingsSection,
  args: { title: "Chess accounts", children: null },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SettingsSection>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Accounts: Story = {
  args: {
    children: (
      <>
        <SettingsRow
          lead={{ player: "ATG_515" }}
          title="ATG_515"
          detail="Chess.com"
          action={<Button variant="ghost" size="small" label="Remove" />}
        />
        <SettingsRow
          lead={{ icon: "plus" }}
          title="Add an account"
          action={<Button size="small" label="Add" />}
        />
      </>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(2);
  },
};

export const LogIn: Story = {
  args: {
    title: "Log in",
    children: (
      <SettingsRow
        lead={{ letter: "G" }}
        title="Google"
        detail="a.very.long.address.that.does.not.fit@example.com"
        action={<Button size="small" label="Log out" />}
      />
    ),
  },
};

export const Danger: Story = {
  args: {
    title: "Your data",
    children: (
      <SettingsRow
        lead={{ icon: "x-circle" }}
        title="Delete my data"
        action={<Button variant="danger" size="small" label="Delete" />}
      />
    ),
  },
};
