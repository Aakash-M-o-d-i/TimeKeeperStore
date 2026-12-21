import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command:
      "npm run build && AUTH_DB=:memory: PORT=4173 node server/start.mjs",
    url: "http://127.0.0.1:4173",
  },
  timeout: 30000,
});
