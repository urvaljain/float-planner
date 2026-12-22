import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.FLOAT_TEST_URL ?? "http://127.0.0.1:3217";

export default defineConfig({
  testDir: "./tests",
  use: { ...devices["Desktop Chrome"], baseURL, reducedMotion: "reduce" },
  webServer: process.env.FLOAT_TEST_URL ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3217",
    url: baseURL,
  },
});
