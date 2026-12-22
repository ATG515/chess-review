import next from "eslint-config-next";
import nextTypescript from "eslint-config-next/typescript";
import query from "@tanstack/eslint-plugin-query";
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
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "public/**",
    "storybook-static/**",
    "next-env.d.ts",
  ]),
]);
