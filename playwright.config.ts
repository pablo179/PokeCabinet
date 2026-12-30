import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'integration',
  workers: 3,
  timeout: 60000,
  use: {
    channel: process.env.PILOT_BROWSER || undefined,
    baseURL: 'http://127.0.0.1:5193/',
    locale: 'en-US',
    serviceWorkers: 'block',
  },
  globalSetup: './integration/startTestServers.ts',
})
