import next from "eslint-config-next";
import nextTypescript from "eslint-config-next/typescript";
import tailwind from "eslint-plugin-better-tailwindcss";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  ...next,
  ...nextTypescript,
  prettier,
  { rules: { "react/no-unescaped-entities": "off" } },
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
        { patterns: ["@/ui/*", "@base-ui/*"] },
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
