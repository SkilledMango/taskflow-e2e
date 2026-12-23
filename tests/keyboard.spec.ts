import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../fixtures/test';
import { makeUser } from '../fixtures/users';

/**
 * Keyboard-only operation.
 *
 * The mouse-driven specs prove the flows work; these prove a user who
 * never touches the mouse can do the same: sane tab order, visible
 * focus, Enter to submit, and card actions reachable by Tab.
 */

/** Press Tab until `target` holds focus (bounded, so a broken tab order fails). */
async function tabUntil(page: Page, target: Locator, maxTabs = 25): Promise<void> {
  for (let i = 0; i < maxTabs; i++) {
    const focused = await target
      .evaluate((el) => el === document.activeElement)
      .catch(() => false);
    if (focused) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

test.describe('keyboard navigation', () => {
  test('sign-in tab order is email, password, submit, switch mode', async ({
    page,
    authPage,
  }) => {
    await authPage.goto();

    await page.keyboard.press('Tab');
    await expect(authPage.emailInput).toBeFocused();

    // Focus must be visible, not just present.
    const outline = await authPage.emailInput.evaluate((el) => {
      const style = getComputedStyle(el);
      return { outlineStyle: style.outlineStyle, boxShadow: style.boxShadow };
    });
    expect(
      outline.outlineStyle !== 'none' || outline.boxShadow !== 'none',
      `focused input has no visible focus indicator: ${JSON.stringify(outline)}`,
    ).toBe(true);

    await page.keyboard.press('Tab');
    await expect(authPage.passwordInput).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(authPage.submitButton).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(authPage.switchModeButton).toBeFocused();
  });

  test('registers a new account using only the keyboard', async ({
    page,
    authPage,
    tasksPage,
  }) => {
    const user = makeUser('keyboard');

    await authPage.goto();
    await tabUntil(page, authPage.switchModeButton);
    await page.keyboard.press('Enter');
    await expect(authPage.submitButton).toHaveText('Create account');

    await tabUntil(page, authPage.emailInput);
    await page.keyboard.type(user.email);
    await page.keyboard.press('Tab');
    await expect(authPage.passwordInput).toBeFocused();
    await page.keyboard.type(user.password);

    // Enter inside the form submits it — no need to tab to the button.
    await page.keyboard.press('Enter');
    await tasksPage.expectLoaded();
    await tasksPage.expectSignedInAs(user.email);
  });

  test('creates a task from the keyboard and submits with Enter', async ({
    page,
    authedTasksPage,
  }) => {
    await tabUntil(page, authedTasksPage.newTitleInput);
    await page.keyboard.type('Typed, not clicked');
    await page.keyboard.press('Enter');

    await authedTasksPage.expectTaskInColumn('Typed, not clicked', 'To do');
    await authedTasksPage.expectTaskCount(1);
  });

  test('advances a task card using only Tab and Enter', async ({
    page,
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({ title: 'Keyboard advance' });
    const card = await authedTasksPage.card('Keyboard advance');
    await expect(card.advanceButton).toHaveText('Start');

    await tabUntil(page, card.advanceButton);
    await page.keyboard.press('Enter');

    await authedTasksPage.expectTaskInColumn('Keyboard advance', 'In progress');
  });
});
