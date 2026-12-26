import { defineConfig, devices } from "@playwright/test";

const port = 4173;

export default defineConfig({
  testDir: "specs",
  forbidOnly: true,
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: {
    command: `pnpm build && pnpm preview --port ${port} --strictPort`,
    cwd: "fixtures/vite-react",
    port,
    reuseExistingServer: false,
  },
});
