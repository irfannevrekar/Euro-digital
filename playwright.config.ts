import { defineConfig } from "@playwright/test";

/**
 * Voice assistant end-to-end tests. They talk to the real voice service, so they need
 * GEMINI_API_KEY on the server being tested (XAI_API_KEY for VOICE_ENGINE=xai, the earlier engine).
 *
 *   Local:  npm run dev -- --port 5199   then   npm run test:voice:e2e
 *   Live:   VOICE_TEST_URL=https://<deployment> npm run test:voice:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 150_000,
  expect: { timeout: 45_000 },
  workers: 1,
  retries: 1,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: process.env.VOICE_TEST_URL ?? "http://localhost:5199",
    viewport: { width: 1366, height: 820 },
    trace: "retain-on-failure",
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
});
