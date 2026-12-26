import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4203";

export default defineConfig({
  testDir: "specs",
  testMatch: "angular*",
  forbidOnly: true,
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm build && node dist/fixture/server/server.mjs",
    cwd: "fixtures/angular",
    url,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 2_000 },
    reuseExistingServer: false,
    env: { PORT: "4203", NG_CLI_ANALYTICS: "false" },
  },
});
