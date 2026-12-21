import { test as base, expect } from '@playwright/test';
import { AuthPage } from '../pages/AuthPage';
import { TasksPage } from '../pages/TasksPage';
import { registerViaApi, type AuthSession } from './users';

/**
 * Extended test with TaskFlow fixtures:
 *
 * - `authPage` / `tasksPage`: page objects bound to the test's page.
 * - `session`: a freshly registered user (via API) for tests that need one.
 * - `authedTasksPage`: the board, already signed in as `session`.
 *
 * Signing in through the API + localStorage keeps task tests fast and
 * focused; the UI sign-in/registration flows themselves are covered
 * separately in tests/auth.spec.ts.
 */

interface TaskFlowFixtures {
  authPage: AuthPage;
  tasksPage: TasksPage;
  session: AuthSession;
  authedTasksPage: TasksPage;
}

export const test = base.extend<TaskFlowFixtures>({
  authPage: async ({ page }, use) => {
    await use(new AuthPage(page));
  },

  tasksPage: async ({ page }, use) => {
    await use(new TasksPage(page));
  },

  session: async ({ request }, use) => {
    await use(await registerViaApi(request));
  },

  authedTasksPage: async ({ page, session }, use) => {
    // TaskFlow stores its JWT in localStorage (see frontend/src/api.ts).
    // Seed it before the app loads so the board opens signed in.
    await page.addInitScript(
      ([token, email]) => {
        localStorage.setItem('taskflow.token', token);
        localStorage.setItem('taskflow.email', email);
      },
      [session.token, session.email] as const,
    );
    const tasksPage = new TasksPage(page);
    await tasksPage.goto();
    await tasksPage.expectSignedInAs(session.email);
    await use(tasksPage);
  },
});

export { expect };
