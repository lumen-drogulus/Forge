// Smoke tests for FORGE. Run with: npm test
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  // Some tests open the app five or six times, about 5 s each on GitHub's machine.
  // At 30 s one of them ran out of time on a slow day with nothing wrong (v0.61.2).
  timeout: 60000,
  retries: process.env.CI ? 1 : 0,
  // Every test opens its own browser with its own storage, so all of them can
  // run side by side, tests of one file included. GitHub's machine has 4 cores.
  fullyParallel: true,
  workers: process.env.CI ? 4 : undefined,
  // On GitHub: each test's time in the log, and failures marked on the pull request.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // The uncle's Moto G Play: the tightest screen any copy runs on.
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
    trace: 'off'
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'node tests/server.js',
    url: 'http://localhost:4173/index.html',
    reuseExistingServer: !process.env.CI
  }
});
