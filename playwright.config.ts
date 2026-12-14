import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 65000,
  expect: { timeout: 12000 },
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:8792',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--autoplay-policy=no-user-gesture-required'],
    },
  },
  webServer: {
    command: 'node tests/e2e/serve.ts',
    url: 'http://127.0.0.1:8792/api/health',
    timeout: 60000,
    reuseExistingServer: false,
  },
})
