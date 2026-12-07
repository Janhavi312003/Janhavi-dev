import { defineConfig, devices } from '@playwright/test';

const PORT = '4173';

/**
 * PW_GPU=1 launches Chromium with hardware GPU acceleration, for measuring
 * real rendering performance. By default headless Chromium renders WebGL in
 * software (SwiftShader), which is slow and not representative of devices.
 */
const gpuArgs = process.env['PW_GPU']
  ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11']
  : [];

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { args: gpuArgs } },
    },
  ],
  // Tests run against the production build, served by Vite's preview server.
  webServer: {
    command: `vite build && vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
