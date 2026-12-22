import path from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: [
            "tests/**/*.test.ts",
            "src/**/*.test.ts",
            "supabase/**/*.test.ts",
          ],
        },
      },
      {
        // Opens every story in a real browser: it must render without errors,
        // pass its interaction test and pass the accessibility check.
        plugins: [
          storybookTest({
            configDir: path.join(import.meta.dirname, ".storybook"),
          }),
        ],
        resolve: { alias },
        test: {
          name: "components",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: { executablePath: process.env.CHROMIUM_PATH },
            }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
