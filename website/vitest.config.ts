import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import vue from "@vitejs/plugin-vue";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { angular } from "../packages/angular/vite-plugin.ts";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url)).replaceAll("\\", "/");

export default defineConfig({
  plugins: [angular(path("tsconfig.json"), path("examples/")), vue(), svelte()],
  // Named here, because Vite reloads a test when it finds a dependency late.
  optimizeDeps: {
    include: [
      "@angular/compiler",
      "@angular/core",
      "@angular/platform-browser",
      "react",
      "react/jsx-dev-runtime",
      "react-dom/client",
      "vue",
    ],
  },
  test: {
    include: ["examples/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
    },
  },
});
