import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildCss, OUTPUT } from "../../../scripts/build-tokens";
import tokens from "./tokens.json";

const squash = (css: string) => css.replace(/[\s;]+/g, "").toLowerCase();

it("tokens.css matches tokens.json (run npm run tokens)", () => {
  expect(squash(readFileSync(OUTPUT, "utf8"))).toBe(squash(buildCss()));
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

it.each([
  ["text/primary", "bg/canvas"],
  ["text/secondary", "bg/inset-strong"],
  ["text/tertiary", "bg/canvas"],
  ["text/on-ink", "bg/ink"],
  ["text/on-ink-muted", "bg/ink"],
  ["text/on-signal", "bg/signal"],
  ["text/accent", "bg/signal-subtle"],
  ["status/success", "status/success-bg"],
  ["status/warning", "status/warning-bg"],
  ["status/danger", "status/danger-bg"],
  ["status/info", "status/info-bg"],
] as const)("%s is readable on %s", (text, background) => {
  const hex = (name: keyof typeof tokens.color) =>
    tokens.primitives[
      tokens.color[name].light as keyof typeof tokens.primitives
    ];
  expect(contrast(hex(text), hex(background))).toBeGreaterThanOrEqual(4.5);
});
