import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://localhost:3003", headless: true },
  webServer: [
    {
      command: "pnpm dev --port 3003 --strictPort",
      url: "http://localhost:3003",
      reuseExistingServer: true,
    },
    {
      command: "pnpm exec vite preview --port 4179 --strictPort",
      url: "http://localhost:4179",
      reuseExistingServer: true,
    },
  ],
});
