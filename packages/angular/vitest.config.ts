import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { angular } from "./vite-plugin.ts";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url)).replaceAll("\\", "/");

const browserTests = "src/**/*.browser.test.ts";
const shared = {
  plugins: [angular(path("tsconfig.json"), path("src/"))],
  resolve: {
    alias: [
      { find: /^unlockkit$/, replacement: path("../unlockkit/src/index.ts") },
      { find: /^unlockkit\/internal$/, replacement: path("../unlockkit/src/internal.ts") },
    ],
  },
};

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: { name: "node", include: ["src/**/*.test.ts"], exclude: [browserTests] },
      },
      {
        ...shared,
        // Named here, because Vite reloads a test when it finds a dependency late.
        optimizeDeps: {
          include: ["@angular/compiler", "@angular/core", "@angular/platform-browser", "zone.js"],
        },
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
