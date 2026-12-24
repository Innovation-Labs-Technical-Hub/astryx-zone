import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {baseURL: 'http://localhost:4174'},
  webServer: {
    command: 'npm run dev -- --port 4174',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
  },
});
