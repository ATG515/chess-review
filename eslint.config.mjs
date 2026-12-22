import next from "eslint-config-next";
import nextTypescript from "eslint-config-next/typescript";
import query from "@tanstack/eslint-plugin-query";
import tailwind from "eslint-plugin-better-tailwindcss";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...next,
  ...nextTypescript,
  ...query.configs["flat/recommended"],
  prettier,
  { rules: { "react/no-unescaped-entities": "off" } },
  {
    // Screens inherited from Chesskit. They are deleted as the new ones land,
    // so their older patterns are reported but don't block a change.
    files: [
      "src/sections/**",
      "src/components/**",
      "src/pages/**",
      "src/hooks/**",
    ],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
    },
  },
  {
    // Only design values may be used. A class that doesn't come from the
    // tokens, or a value typed by hand, fails the check.
    files: ["src/ui/**/*.tsx", "src/screens/**/*.tsx"],
    plugins: { "better-tailwindcss": tailwind },
    settings: { "better-tailwindcss": { entryPoint: "src/ui/styles.css" } },
    rules: {
      "better-tailwindcss/no-unknown-classes": "error",
      "better-tailwindcss/no-restricted-classes": [
        "error",
        {
          restrict: [
            {
              pattern: "^.*\\[(?!&).*$",
              message: "Use a design value, not one typed by hand.",
            },
          ],
        },
      ],
    },
  },
  {
    // Screens use the design system through its front door, and never
    // reach into another part's files.
    files: ["src/screens/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["@/ui/*", "@base-ui/*", "@mui/*", "@/sections/*"] },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "public/**",
    "storybook-static/**",
    "next-env.d.ts",
  ]),
]);
