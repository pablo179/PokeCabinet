import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5175',
    channel: process.env.PILOT_BROWSER || undefined,
    hasTouch: true,
  },
  globalSetup: './tests/startExamples.ts',
})
