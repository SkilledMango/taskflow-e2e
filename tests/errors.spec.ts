import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test';
import type { AuthSession } from '../fixtures/users';

/**
 * Error states: what the user sees when the session is no longer valid
 * or the API fails. Route interception (`page.route`) simulates server
 * and network failures deterministically — no need to kill the real API.
 *
 * The contract under test:
 * - 401 (invalid/expired token) signs the user out and clears storage.
 * - Other failures (500, network) show an error but keep the session.
 * - A failed mutation is reported, never silently swallowed.
 */

/** Seed a session into localStorage before the app loads (as the fixture does). */
async function seedSession(page: Page, session: AuthSession): Promise<void> {
  await page.addInitScript(
    ([token, email]) => {
      localStorage.setItem('taskflow.token', token);
      localStorage.setItem('taskflow.email', email);
    },
    [session.token, session.email] as const,
  );
}

test.describe('error states', () => {
  test('an invalid stored token signs the user out and clears storage', async ({
    page,
    authPage,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem('taskflow.token', 'not-a-real-jwt');
      localStorage.setItem('taskflow.email', 'stale@example.com');
    });

    await page.goto('/');

    // The API rejects the token with 401: back to sign-in, nothing left stored.
    await authPage.expectVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
    const stored = await page.evaluate(() => ({
      token: localStorage.getItem('taskflow.token'),
      email: localStorage.getItem('taskflow.email'),
    }));
    expect(stored).toEqual({ token: null, email: null });
  });

  test('a 401 while loading tasks (expired session) signs the user out', async ({
    page,
    session,
    authPage,
  }) => {
    await seedSession(page, session);
    await page.route('**/api/tasks*', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      }),
    );

    await page.goto('/');

    await authPage.expectVisible();
    const token = await page.evaluate(() => localStorage.getItem('taskflow.token'));
    expect(token).toBeNull();
  });

  test('a 500 while loading tasks shows the error and keeps the session', async ({
    page,
    session,
    tasksPage,
  }) => {
    await seedSession(page, session);
    await page.route('**/api/tasks*', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Database unavailable.' }),
      }),
    );

    await page.goto('/');

    await expect(tasksPage.errorMessage).toBeVisible();
    await expect(tasksPage.errorMessage).toContainText('Database unavailable.');
    // A server error is not an auth failure: still signed in, board shown.
    await tasksPage.expectSignedInAs(session.email);
    await expect(tasksPage.board).toBeVisible();
    await tasksPage.expectTaskCount(0);
  });

  test('a network failure while loading tasks shows an error, not a blank board', async ({
    page,
    session,
    tasksPage,
  }) => {
    await seedSession(page, session);
    await page.route('**/api/tasks*', (route) => route.abort('failed'));

    await page.goto('/');

    await expect(tasksPage.errorMessage).toBeVisible();
    await expect(tasksPage.errorMessage).toContainText(/fetch|network/i);
    await tasksPage.expectSignedInAs(session.email);
  });

  test('a failed task creation shows the error and keeps the typed title', async ({
    page,
    authedTasksPage,
  }) => {
    await page.route('**/api/tasks', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Could not save the task.' }),
          })
        : route.continue(),
    );

    await authedTasksPage.createTask({ title: 'Will not save' });

    await expect(page.locator('form.task-form p.error')).toContainText(
      'Could not save the task.',
    );
    // The form keeps the input so the user can retry, and no card appears.
    await expect(authedTasksPage.newTitleInput).toHaveValue('Will not save');
    await authedTasksPage.expectTaskAbsent('Will not save');
    await authedTasksPage.expectTaskCount(0);
  });

  test('a failed status change is reported and the card stays put', async ({
    page,
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({ title: 'Stuck in To do' });
    const card = await authedTasksPage.card('Stuck in To do');

    await page.route('**/api/tasks/*', (route) =>
      route.request().method() === 'PUT'
        ? route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Update failed.' }),
          })
        : route.continue(),
    );

    await card.advance();

    // The failure must surface to the user — not vanish as an unhandled
    // rejection — and the card must not pretend it moved.
    await expect(authedTasksPage.errorMessage).toBeVisible();
    await expect(authedTasksPage.errorMessage).toContainText('Update failed.');
    await authedTasksPage.expectTaskInColumn('Stuck in To do', 'To do');
  });
});
