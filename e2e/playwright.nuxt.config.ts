import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4183";

export default defineConfig({
  testDir: "specs",
  testMatch: "nuxt*",
  forbidOnly: true,
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm build && node .output/server/index.mjs",
    cwd: "fixtures/nuxt",
    url,
    timeout: 120_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 2_000 },
    reuseExistingServer: false,
    env: { HOST: "localhost", PORT: "4183", NUXT_TELEMETRY_DISABLED: "1" },
  },
});
