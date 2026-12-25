import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.pw.ts',
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:5181',
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.NAYA_CHROMIUM_PATH },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5181 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5181',
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:5355',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_naya_e2e',
    },
  },
})
