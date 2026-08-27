import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3333);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npx next start --hostname 127.0.0.1 --port ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  projects: [
    { name: "chromium-390", use: { ...devices["iPhone 12"], viewport: { width: 390, height: 844 } } },
    { name: "chromium-768", use: { viewport: { width: 768, height: 1024 } } },
    { name: "chromium-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
