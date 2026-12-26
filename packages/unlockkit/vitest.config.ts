import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const react18 = (name: string) =>
  fileURLToPath(new URL(`../../e2e/fixtures/react-18/node_modules/${name}`, import.meta.url));

const browserTests = "src/**/*.browser.test.{ts,tsx}";

const browser = {
  enabled: true,
  headless: true,
  screenshotFailures: false,
  provider: playwright(),
  instances: [{ browser: "chromium" as const }],
};

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/core/**/*.ts"],
      thresholds: { branches: 95 },
    },
    projects: [
      {
        plugins: [svelte()],
        test: { name: "node", include: ["src/**/*.test.{ts,tsx}"], exclude: [browserTests] },
      },
      {
        plugins: [svelte()],
        test: {
          name: "browser",
          include: [browserTests],
          browser,
        },
      },
      {
        resolve: { alias: { react: react18("react"), "react-dom": react18("react-dom") } },
        test: {
          name: "react 18",
          include: ["src/react/*.browser.test.tsx"],
          browser: { ...browser, instances: [{ browser: "chromium", name: "react 18" }] },
        },
      },
    ],
  },
});
