import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for the TaskFlow E2E suite.
 *
 * By default Playwright starts the whole stack itself:
 *   1. the ASP.NET Core API  (http://localhost:5000, throwaway SQLite file)
 *   2. the Vite dev server   (http://localhost:5173, proxies /api to the API)
 *
 * Set SKIP_WEBSERVER=1 to run against an already-running stack instead.
 * TASKFLOW_DIR points at the TaskFlow checkout (default: ../taskflow).
 */

const isCI = !!process.env.CI;
const taskflowDir = process.env.TASKFLOW_DIR ?? '../taskflow';
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export default defineConfig({
  testDir: './tests',
  // Tests are independent (each registers its own user), so run them in parallel.
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },

  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ],

  use: {
    baseURL,
    // Keep evidence for debugging failures without slowing down green runs.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // Optional: point at a system Chrome/Chromium instead of the bundled
    // browser (useful in restricted environments where the download is blocked).
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : undefined,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Cross-browser coverage is a one-line addition when needed, e.g.:
    // { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],

  webServer: process.env.SKIP_WEBSERVER
    ? undefined
    : [
        {
          command:
            `dotnet run --project ${taskflowDir}/backend/TaskFlow.Api ` +
            '--urls http://localhost:5000',
          // Swagger is only mapped in Development, which doubles as a health check.
          url: 'http://localhost:5000/swagger/index.html',
          reuseExistingServer: !isCI,
          timeout: 180_000,
          env: {
            ASPNETCORE_ENVIRONMENT: 'Development',
            // Throwaway database so test runs never touch a dev database.
            ConnectionStrings__DefaultConnection: 'Data Source=taskflow-e2e.db',
          },
        },
        {
          command: 'npm run dev -- --port 5173 --strictPort',
          cwd: `${taskflowDir}/frontend`,
          url: 'http://localhost:5173',
          reuseExistingServer: !isCI,
          timeout: 120_000,
        },
      ],
});
