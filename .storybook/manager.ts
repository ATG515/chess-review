import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";
import { APP } from "../src/config/app";
import tokens from "../src/ui/tokens/tokens.json" with { type: "json" };

const color = tokens.primitives;

addons.setConfig({
  theme: create({
    base: "light",
    brandTitle: `${APP.name} design system`,
    colorPrimary: color["neutral/950"],
    colorSecondary: color["lime/700"],
    appBg: color["neutral/50"],
    appContentBg: color["neutral/0"],
    appBorderColor: color["neutral/200"],
    appBorderRadius: 6,
    textColor: color["neutral/950"],
    barSelectedColor: color["neutral/950"],
  }),
  sidebar: { showRoots: true },
});
