import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  // WebKit download artifacts can briefly lock on Windows when projects run in parallel.
  workers: process.platform === 'win32' ? 1 : undefined,
  expect: { timeout: 5000 },
  use: { baseURL: 'http://127.0.0.1:4173', headless: true, acceptDownloads: true },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 4173 --bypass-lock', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 30000 },
  projects: [
    { name: 'chromium', testMatch: '**/pixelkit.spec.js', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: '**/pixelkit.spec.js', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: '**/pixelkit.spec.js', use: { ...devices['Desktop Safari'] } },
    {
      name: 'firefox-headed-download',
      testMatch: '**/firefox-download.spec.js',
      use: {
        ...devices['Desktop Firefox'],
        headless: false,
        launchOptions: {
          firefoxUserPrefs: {
            'browser.download.viewableInternally.enabledTypes': 'pdf,svg+xml,xml',
            'browser.download.viewableInternally.typeWasRegistered.webp': false,
            'browser.helperApps.neverAsk.saveToDisk': 'application/octet-stream,image/webp',
            'browser.download.always_ask_before_handling_new_types': false,
            'browser.download.useDownloadDir': true,
          },
        },
      },
    },
  ],
});
