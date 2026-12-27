import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'integration',
  timeout: 60000,
  use: {
    channel: process.env.PILOT_BROWSER || undefined,
    locale: 'en-US',
    serviceWorkers: 'block',
  },
  globalSetup: './integration/startPilot.ts',
})
