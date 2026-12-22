import type { Preview } from "@storybook/nextjs-vite";
import { useLayoutEffect } from "react";
import { TooltipProvider } from "../src/ui/tooltip/Tooltip";
import "../src/ui/styles.css";
import "./docs.css";

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Light or dark values",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        items: ["light", "dark"],
        dynamicTitle: true,
      },
    },
    board: {
      description: "Board colours",
      toolbar: {
        title: "Board",
        icon: "grid",
        items: ["stone", "green", "walnut", "night"],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "light", board: "stone" },
  parameters: {
    layout: "centered",
    // Any accessibility problem fails the checks.
    a11y: { test: "error" },
    controls: { expanded: true },
    options: {
      storySort: {
        order: [
          "Start here",
          "Foundations",
          "Basics",
          "Navigation",
          "Chess",
          "Cards",
        ],
      },
    },
  },
  decorators: [
    function Themed(Story, { globals, parameters }) {
      // On the page itself, so menus and dialogs get the values too.
      useLayoutEffect(() => {
        document.documentElement.dataset.theme = globals.theme;
        document.documentElement.dataset.board = globals.board;
      }, [globals.theme, globals.board]);
      return (
        <div
          className={
            parameters.layout === "fullscreen" ? undefined : "catalogue-story"
          }
        >
          <TooltipProvider>
            <Story />
          </TooltipProvider>
        </div>
      );
    },
  ],
};

export default preview;
