import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";
import { PhoneTabBar } from "./PhoneTabBar";

const meta = {
  title: "Navigation/Phone tab bar",
  component: PhoneTabBar,
  args: {
    active: "home",
    account: { username: "ATG_515", site: "Chess.com" },
    accountItems: [{ label: "Sign out", icon: "log-out", onSelect: fn() }],
  },
  decorators: [
    (Story) => (
      <div className="w-phone">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PhoneTabBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Home: Story = {};
export const Games: Story = { args: { active: "games" } };
export const Play: Story = { args: { active: "play" } };

/** The longest name on a phone of 390 px. */
export const LongestName: Story = {
  args: { active: "endgames" },
  play: async ({ canvas }) => {
    const places = canvas.getByRole("list");
    await expect(places.scrollWidth).toBeLessThanOrEqual(places.clientWidth);
    await expect(canvas.getByText("Endgames")).toBeVisible();
  },
};

/** On a phone of 360 px the name goes. Nothing covers the account. */
export const Narrow: Story = {
  args: { active: "endgames" },
  decorators: [
    (Story) => (
      <div style={{ width: 328 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const places = canvas.getByRole("list");
    await expect(places.scrollWidth).toBeLessThanOrEqual(places.clientWidth);
  },
};
