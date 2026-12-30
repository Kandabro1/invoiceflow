import { defineConfig, devices } from "@playwright/test";

const BRAVE_PATH =
  "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 45_000,
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
    acceptDownloads: true,
    headless: true,
    launchOptions: {
      executablePath: BRAVE_PATH,
    },
  },
  projects: [
    {
      name: "brave",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
});