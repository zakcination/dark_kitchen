import { defineConfig, devices } from "@playwright/test";

// e2e config. A `webServer` (next dev/start) will be added in Step 2, when there
// are real flows to drive (spec §9: browse → egg method → add avocado → checkout).
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
