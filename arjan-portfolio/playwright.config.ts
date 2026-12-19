import { defineConfig } from "@playwright/test";

const baseURL = process.env.PORTFOLIO_TEST_URL || "http://127.0.0.1:3772";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  use: { baseURL, reducedMotion: "reduce", trace: "retain-on-failure" },
  webServer: process.env.PORTFOLIO_TEST_URL ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 -p 3772",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "desktop-chromium", use: { browserName: "chromium" } },
    { name: "mobile-webkit", use: { browserName: "webkit", viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "firefox", use: { browserName: "firefox", launchOptions: { executablePath: process.env.FIREFOX_PATH } } },
  ],
});
