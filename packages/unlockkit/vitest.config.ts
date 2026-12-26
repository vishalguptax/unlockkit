import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const browserTests = "src/**/*.browser.test.{ts,tsx}";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/core/**/*.ts"],
      thresholds: { branches: 95 },
    },
    projects: [
      { test: { name: "node", include: ["src/**/*.test.{ts,tsx}"], exclude: [browserTests] } },
      {
        test: {
          name: "browser",
          include: [browserTests],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
