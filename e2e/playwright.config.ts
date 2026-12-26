import { defineConfig, devices } from "@playwright/test";

const reactUrl = "http://localhost:4173";
const nextUrl = "http://localhost:4174";
const server = {
  gracefulShutdown: { signal: "SIGTERM", timeout: 2_000 },
  reuseExistingServer: false,
} as const;

export default defineConfig({
  testDir: "specs",
  forbidOnly: true,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: reactUrl, trace: "retain-on-failure" },
  projects: [
    // Only Chromium has virtual authenticators, so the flows run there.
    { name: "chromium", testMatch: ["package*", "react-*"], use: devices["Desktop Chrome"] },
    { name: "firefox", testMatch: "react-browsers*", use: devices["Desktop Firefox"] },
    { name: "webkit", testMatch: "react-browsers*", use: devices["Desktop Safari"] },
    {
      name: "next",
      testMatch: "next*",
      use: { ...devices["Desktop Chrome"], baseURL: nextUrl },
    },
  ],
  webServer: [
    {
      ...server,
      command: "pnpm build && pnpm preview --port 4173 --strictPort",
      cwd: "fixtures/vite-react",
      url: reactUrl,
    },
    {
      ...server,
      command: "pnpm build && pnpm preview -p 4174",
      cwd: "fixtures/next",
      url: nextUrl,
      timeout: 120_000,
      env: { NEXT_TELEMETRY_DISABLED: "1" },
    },
  ],
});
