import { test, expect } from '../fixtures/test';
import { makeUser, registerViaApi } from '../fixtures/users';

/**
 * Authentication flows through the real UI: registration, sign-in,
 * error handling, sign-out, and the unauthenticated guard.
 */
test.describe('authentication', () => {
  test('shows the sign-in form by default', async ({ authPage }) => {
    await authPage.goto();
    await expect(authPage.submitButton).toHaveText('Sign in');
    await expect(authPage.switchModeButton).toHaveText('Create an account');
  });

  test('registers a new account and lands on an empty board', async ({
    authPage,
    tasksPage,
  }) => {
    const user = makeUser('register');

    await authPage.goto();
    await authPage.register(user);

    await tasksPage.expectLoaded();
    await tasksPage.expectSignedInAs(user.email);
    await tasksPage.expectTaskCount(0);
    await tasksPage.expectColumnEmpty('To do');
    await tasksPage.expectColumnEmpty('In progress');
    await tasksPage.expectColumnEmpty('Done');
  });

  test('signs in with an existing account', async ({ authPage, tasksPage, request }) => {
    const user = makeUser('signin');
    await registerViaApi(request, user);

    await authPage.goto();
    await authPage.login(user);

    await tasksPage.expectLoaded();
    await tasksPage.expectSignedInAs(user.email);
  });

  test('rejects a wrong password and stays on the auth screen', async ({
    authPage,
    request,
  }) => {
    const user = makeUser('wrongpass');
    await registerViaApi(request, user);

    await authPage.goto();
    await authPage.login({ ...user, password: 'not-the-password' });

    await authPage.expectError('Invalid email or password.');
    await authPage.expectVisible();
  });

  test('rejects registration with an already-registered email', async ({
    authPage,
    request,
  }) => {
    const user = makeUser('duplicate');
    await registerViaApi(request, user);

    await authPage.goto();
    await authPage.register(user);

    await authPage.expectError('An account with this email already exists.');
    await authPage.expectVisible();
  });

  test('signing out returns to the auth screen', async ({ authedTasksPage, authPage }) => {
    await authedTasksPage.signOut();
    await authPage.expectVisible();
    await expect(authPage.submitButton).toHaveText('Sign in');
  });

  test('the board is not reachable without signing in', async ({ page, authPage }) => {
    // A fresh browser context has no stored token: the app must show auth,
    // not the board.
    await page.goto('/');
    await authPage.expectVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'New task' })).toHaveCount(0);
  });
});
