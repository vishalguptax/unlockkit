import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4193";

export default defineConfig({
  testDir: "specs",
  testMatch: "sveltekit*",
  forbidOnly: true,
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm build && pnpm preview --port 4193 --strictPort",
    cwd: "fixtures/sveltekit",
    url,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 2_000 },
    reuseExistingServer: false,
  },
});
