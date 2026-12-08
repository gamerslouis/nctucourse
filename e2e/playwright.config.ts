import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import {
  anonApiPort, anonApiURL, apiPort, apiURL, baseURL, courseURL, coursePort, e2eRoot,
  frontendCmd, frontendDir, frontendEnv, frontendPort, reuseServers,
} from './harness/env.mjs';

// Fail fast (without killing anything) if our ports are taken by something else.
// TEST_WORKER_INDEX is only defined inside workers, which load this file again.
if (!reuseServers && process.env.TEST_WORKER_INDEX === undefined) {
  try {
    execFileSync(process.execPath, [
      path.join(e2eRoot, 'harness', 'check-ports.mjs'),
      `frontend=${frontendPort}`, `api=${apiPort}`, `anonymous-api=${anonApiPort}`, `course-data=${coursePort}`,
    ], { stdio: 'inherit' });
  } catch {
    process.exit(1);
  }
}

const harness = (f: string) => `node ${JSON.stringify(path.join(e2eRoot, 'harness', f))}`;
const serverTimeout = 240_000;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  // One shared account/DB => serial execution; tests reset server state themselves, so the
  // order is irrelevant (see tests/fixtures.ts).
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' } },
  reporter: [['list'], ['html', { open: 'never' }]],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}-{platform}{ext}',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    acceptDownloads: true,
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: [/anonymous\.spec\.ts/, /mobile.*\.spec\.ts/],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    },
    {
      name: 'anonymous',
      testMatch: /anonymous\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    },
    {
      name: 'mobile',
      testMatch: /mobile.*\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: [
    {
      name: 'course-data',
      command: harness('course-server.mjs'),
      url: `${courseURL}/healthz`,
      reuseExistingServer: reuseServers,
      timeout: 30_000,
      stdout: 'pipe',
    },
    {
      name: 'backend',
      command: harness('backend.mjs'),
      url: `${apiURL}/api/simulation/semesters/`,
      reuseExistingServer: reuseServers,
      timeout: serverTimeout,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      name: 'backend-anonymous',
      command: harness('backend.mjs'),
      env: { E2E_ROLE: 'anonymous' },
      url: `${anonApiURL}/api/simulation/semesters/`,
      reuseExistingServer: reuseServers,
      timeout: serverTimeout,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      name: 'frontend',
      command: frontendCmd,
      cwd: frontendDir,
      url: baseURL,
      reuseExistingServer: reuseServers,
      timeout: 300_000,
      stdout: 'pipe',
      env: frontendEnv,
    },
  ],
});
