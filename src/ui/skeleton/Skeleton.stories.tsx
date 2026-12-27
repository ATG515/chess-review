import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Skeleton } from "./Skeleton";

const meta = {
  title: "Basics/Skeleton",
  component: Skeleton,
} satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The shape of a game row. */
export const Default: Story = {
  render: () => (
    <div aria-busy className="flex w-field items-center gap-16">
      <span className="size-52">
        <Skeleton shape="block" />
      </span>
      <span className="flex flex-1 flex-col gap-8">
        <span className="h-16">
          <Skeleton />
        </span>
        <span className="h-12 w-1/2">
          <Skeleton />
        </span>
      </span>
      <span className="size-28">
        <Skeleton shape="circle" />
      </span>
    </div>
  ),
};

/** Straight on the page, such as while Home loads. */
export const OnPage: Story = {
  render: () => (
    <div aria-busy className="flex w-field flex-col gap-16 app-surface p-16">
      <span className="h-32">
        <Skeleton on="page" />
      </span>
      <span className="h-128">
        <Skeleton shape="block" on="page" />
      </span>
    </div>
  ),
};
