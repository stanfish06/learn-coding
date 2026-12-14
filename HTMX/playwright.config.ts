import { defineConfig } from "@playwright/test";

const PORT = 3210;

export default defineConfig({
  testDir: "tests",
  // The demo server keeps one shared state, so tests run one at a time.
  workers: 1,
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1440, height: 900 } },
  webServer: {
    command: "bun src/server.ts",
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}/`,
  },
});
