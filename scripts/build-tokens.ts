/**
 * Turns src/ui/tokens/tokens.json (the values from Figma) into the CSS the app
 * uses. Run `npm run tokens` after changing a value. A test fails if the two
 * files disagree.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import tokens from "../src/ui/tokens/tokens.json" with { type: "json" };

interface Style {
  font: string;
  weight: number;
  size: number;
  line: number;
  spacing: number;
  uppercase?: boolean;
  /** The style that replaces this one on phones. */
  phone?: string;
}

const kebab = (name: string) =>
  name.toLowerCase().replaceAll("/", "-").replaceAll(" ", "-");

const FONT_VARS: Record<string, string> = {
  Geist: "--font-sans",
  "Geist Mono": "--font-mono",
  "Instrument Serif": "--font-accent",
  Doto: "--font-numeral",
};

/** Figma groups that map to one kind of Tailwind class: bg-*, text-*, border-*. */
const NAMESPACES: Record<string, string> = {
  bg: "background-color",
  text: "text-color",
  border: "border-color",
};

const themeKey = (name: string) => {
  const [group, ...rest] = name.split("/");
  const namespace = NAMESPACES[group];
  return namespace
    ? `--${namespace}-${kebab(rest.join("/"))}`
    : `--color-${kebab(name)}`;
};

const primitive = (name: string) => {
  const value = (tokens.primitives as Record<string, string>)[name];
  if (!value) throw new Error(`Unknown primitive "${name}"`);
  return value;
};

const px = (value: number) => (value === 0 ? "0px" : `${value / 16}rem`);

const textStyle = (style: Style) =>
  [
    `font-family: var(${FONT_VARS[style.font]});`,
    `font-weight: ${style.weight};`,
    style.font === "Instrument Serif" ? "font-style: italic;" : "",
    `font-size: ${px(style.size)};`,
    `line-height: ${px(style.line)};`,
    `letter-spacing: ${style.spacing / 100}em;`,
    style.uppercase ? "text-transform: uppercase;" : "",
  ].filter(Boolean);

export function buildCss(): string {
  const { light, dark, theme } = { light: [], dark: [], theme: [] } as Record<
    "light" | "dark" | "theme",
    string[]
  >;

  for (const group of [tokens.color, tokens.chess]) {
    for (const [name, value] of Object.entries(group)) {
      const variable = `--c-${kebab(name)}`;
      light.push(`${variable}: ${primitive(value.light)};`);
      dark.push(`${variable}: ${primitive(value.dark)};`);
      theme.push(`${themeKey(name)}: var(${variable});`);
      if (name === "bg/signal") {
        theme.push(`--text-color-signal: var(${variable});`);
      }
      if (name === "bg/surface") {
        theme.push(`--border-color-surface: var(${variable});`);
      }
      // Dividers and thin bars are drawn as backgrounds: bg-border-subtle.
      if (name.startsWith("border/")) {
        theme.push(`--background-color-${kebab(name)}: var(${variable});`);
      }
    }
  }
  // For a light card on a dark page.
  const lightColors = [...light];
  for (const group of [tokens.classification, tokens.avatar]) {
    for (const [name, value] of Object.entries(group)) {
      theme.push(`${themeKey(name)}: ${primitive(value)};`);
    }
  }

  const boardThemes = ["stone", "green", "walnut", "night"] as const;
  const boards = boardThemes.map((boardTheme) => {
    const lines = Object.entries(tokens.board).map(
      ([name, value]) =>
        `--c-board-${kebab(name)}: ${primitive(value[boardTheme])};`
    );
    return `[data-board="${boardTheme}"] { ${lines.join(" ")} }`;
  });
  for (const name of Object.keys(tokens.board)) {
    theme.push(`--color-board-${kebab(name)}: var(--c-board-${kebab(name)});`);
  }

  for (const value of tokens.boxes) {
    theme.push(`--spacing-${value}: ${px(value)};`);
  }
  for (const [name, value] of Object.entries(tokens.containers)) {
    theme.push(`--container-${name}: ${px(value)};`);
  }
  for (const [name, value] of Object.entries(tokens.easing)) {
    light.push(`--ease-${name}: ${value};`);
  }
  for (const value of tokens.space)
    theme.push(`--spacing-${value}: ${px(value)};`);
  for (const [name, value] of Object.entries(tokens.size)) {
    theme.push(`--spacing-${kebab(name)}: ${px(value)};`);
  }
  const phoneLayout: string[] = [];
  for (const [name, value] of Object.entries(tokens.layout)) {
    phoneLayout.push(`--l-${name}: ${px(value.phone)};`);
    light.push(`--l-${name}: ${px(value.desktop)};`);
    theme.push(`--spacing-${name}: var(--l-${name});`);
  }
  for (const [name, value] of Object.entries(tokens.siteRadius)) {
    phoneLayout.push(`--l-radius-${name}: ${value.phone}px;`);
    light.push(`--l-radius-${name}: ${value.desktop}px;`);
    theme.push(`--radius-${name}: var(--l-radius-${name});`);
  }
  for (const [name, value] of Object.entries(tokens.radius)) {
    theme.push(`--radius-${name}: ${value}px;`);
  }
  for (const [name, layers] of Object.entries(tokens.shadow)) {
    theme.push(`--shadow-${kebab(name)}: ${layers.join(", ")};`);
  }
  for (const [name, value] of Object.entries(tokens.breakpoints)) {
    theme.push(`--breakpoint-${name}: ${value / 16}rem;`);
  }
  for (const [name, value] of Object.entries(tokens.motion)) {
    light.push(`--motion-${name}: ${value}ms;`);
  }

  const styles = tokens.text as Record<string, Style>;
  const phoneMax = `${(tokens.breakpoints.tablet - 0.02) / 16}rem`;
  const utilities = Object.entries(styles)
    .filter(([name]) => !name.startsWith("Mobile/"))
    .map(([name, style]) => {
      const lines = textStyle(style);
      if (style.phone) {
        const small = textStyle(styles[style.phone]).filter((line) =>
          /size|height|spacing/.test(line)
        );
        lines.push(`@media (max-width: ${phoneMax}) { ${small.join(" ")} }`);
      }
      return `@utility type-${kebab(name.replace("Heading/", ""))} {\n  ${lines.join("\n  ")}\n}`;
    });
  const motion = Object.keys(tokens.motion).map(
    (name) =>
      `@utility motion-${name} {\n  transition-duration: var(--motion-${name});\n  transition-timing-function: var(--ease-standard);\n}`
  );

  const block = (selector: string, lines: string[]) =>
    `${selector} {\n  ${lines.join("\n  ")}\n}`;

  return [
    "/* Made by scripts/build-tokens.ts from tokens.json. Don't edit by hand. */",
    block(":root", light),
    `@media (max-width: ${phoneMax}) { :root { ${phoneLayout.join(" ")} } }`,
    block('[data-theme="dark"]', dark),
    block('[data-theme="light"]', lightColors),
    `:root, ${boards[0]}`,
    ...boards.slice(1),
    block("@theme inline", ["--*: initial;", ...fonts(), ...theme]),
    ...utilities,
    ...motion,
    "",
  ].join("\n\n");
}

const fonts = () => [
  '--font-sans: "Geist Variable", system-ui, sans-serif;',
  '--font-mono: "Geist Mono Variable", ui-monospace, monospace;',
  '--font-accent: "Instrument Serif", Georgia, serif;',
  '--font-numeral: "Doto", "Geist Mono Variable", monospace;',
];

export const OUTPUT = path.resolve(
  import.meta.dirname,
  "../src/ui/tokens/tokens.css"
);

if (process.argv[1] === import.meta.filename) {
  writeFileSync(OUTPUT, buildCss());
  console.log("Wrote src/ui/tokens/tokens.css");
}
