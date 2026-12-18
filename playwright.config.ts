import { defineConfig } from '@playwright/test'
// Keep the test build separate from any local Vite preview.
const port = 47312
const baseURL = 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 130_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL,
    actionTimeout: 18000,
    viewport: { width: 1360, height: 850 },
    browserName: 'chromium',
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort',
    url: baseURL + '/',
    reuseExistingServer: false,
    timeout: 45_000,
  },
})
