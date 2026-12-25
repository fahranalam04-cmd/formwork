// The browser tests: they open the finished site in a real Chrome and use it. Build it first (npm run build).
import { defineConfig } from '@playwright/test';

const isOnGitHub = Boolean(process.env.CI);
const PORT = 4190;

export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '*.browser.ts',
  outputDir: 'node_modules/.playwright',
  // every page draws the whole figure, so one at a time
  workers: 1,
  retries: isOnGitHub ? 1 : 0,
  timeout: isOnGitHub ? 240_000 : 60_000,
  expect: { timeout: isOnGitHub ? 60_000 : 20_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    channel: 'chrome',
    viewport: { width: 900, height: 500 }, // small, because without a graphics card every pixel costs
    screenshot: 'only-on-failure',
    // GitHub's machines have no graphics card: there Chrome works the picture out on the processor
    launchOptions: { args: isOnGitHub ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
});
