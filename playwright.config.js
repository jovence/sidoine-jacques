import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  // A site that is already online is reached over the real network, which can be slow.
  timeout: process.env.BASE_URL ? 120_000 : 30_000,
  expect: { timeout: process.env.BASE_URL ? 30_000 : 5_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['junit', { outputFile: 'test-results/junit.xml' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:4173',
    screenshot: 'only-on-failure',
    // CHROME_PATH lets you test with a browser that is already installed.
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] },
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 860 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  // BASE_URL tests a site that is already online, so nothing is started here.
  webServer: process.env.BASE_URL ? undefined : { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
