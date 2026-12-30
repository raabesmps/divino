import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: "http://127.0.0.1:4173",
    timezoneId: "America/Sao_Paulo",
    locale: "pt-BR",
    launchOptions: process.env.CHROME ? { executablePath: process.env.CHROME } : {},
  },
  webServer: { command: "node scripts/servir.mjs", url: "http://127.0.0.1:4173", reuseExistingServer: true },
});
