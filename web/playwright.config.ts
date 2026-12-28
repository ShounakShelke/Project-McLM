import { defineConfig } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const cachedHeadless = path.join(
  os.homedir(),
  'Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell'
);
const launchExecutable = fs.existsSync(cachedHeadless) ? cachedHeadless : undefined;

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: './test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: launchExecutable ? { executablePath: launchExecutable } : undefined,
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
