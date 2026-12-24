import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test';
import { makeUser } from '../fixtures/users';

/**
 * Mobile-viewport behaviour (390x844, touch enabled).
 *
 * The desktop specs run at Playwright's Desktop Chrome size, so these
 * cover what only a narrow screen exercises: the board's single-column
 * breakpoint, stacked form fields, and no horizontal scrolling.
 */

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

/** The page must never scroll sideways on a phone. */
async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `horizontal overflow: scrollWidth ${overflow.scrollWidth} > viewport ${overflow.innerWidth}`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

test.describe('responsive (mobile viewport)', () => {
  test('sign-in screen fits the phone and registration works by tap', async ({
    page,
    authPage,
    tasksPage,
  }) => {
    const user = makeUser('mobile');

    await authPage.goto();
    await expectNoHorizontalOverflow(page);

    // The card and its controls stay inside the viewport width.
    for (const control of [authPage.emailInput, authPage.passwordInput, authPage.submitButton]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    }

    await authPage.switchModeButton.tap();
    await expect(authPage.submitButton).toHaveText('Create account');
    await authPage.fillCredentials(user);
    await authPage.submitButton.tap();

    await tasksPage.expectLoaded();
    await expectNoHorizontalOverflow(page);
  });

  test('board columns stack vertically and a task can be created', async ({
    page,
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({ title: 'Mobile task', priority: 'High' });
    await authedTasksPage.expectTaskInColumn('Mobile task', 'To do');
    await expectNoHorizontalOverflow(page);

    // Below the 860px breakpoint the three columns stack in one column:
    // same left edge, increasing top edge.
    const boxes = [];
    for (const label of ['To do', 'In progress', 'Done'] as const) {
      const box = await authedTasksPage.column(label).boundingBox();
      expect(box).not.toBeNull();
      boxes.push(box!);
    }
    expect(Math.abs(boxes[1].x - boxes[0].x)).toBeLessThanOrEqual(1);
    expect(Math.abs(boxes[2].x - boxes[0].x)).toBeLessThanOrEqual(1);
    expect(boxes[1].y).toBeGreaterThan(boxes[0].y);
    expect(boxes[2].y).toBeGreaterThan(boxes[1].y);
  });

  test('new-task fields stack and the priority filter works', async ({
    page,
    authedTasksPage,
  }) => {
    // Status / Priority / Due date sit in one row on desktop; on mobile
    // each field gets its own row.
    const statusBox = await authedTasksPage.newStatusSelect.boundingBox();
    const priorityBox = await authedTasksPage.newPrioritySelect.boundingBox();
    const dueBox = await authedTasksPage.newDueDateInput.boundingBox();
    expect(statusBox).not.toBeNull();
    expect(priorityBox!.y).toBeGreaterThan(statusBox!.y);
    expect(dueBox!.y).toBeGreaterThan(priorityBox!.y);

    // Wait for each create to land before the next: filling the form while
    // the previous save is still in flight races its reset.
    await authedTasksPage.createTask({ title: 'Urgent mobile', priority: 'High' });
    await authedTasksPage.expectTaskInColumn('Urgent mobile', 'To do');
    await authedTasksPage.createTask({ title: 'Later mobile', priority: 'Low' });
    await authedTasksPage.expectTaskInColumn('Later mobile', 'To do');

    await authedTasksPage.filterByPriority('High');
    await authedTasksPage.expectTaskInColumn('Urgent mobile', 'To do');
    await authedTasksPage.expectTaskAbsent('Later mobile');
    await expectNoHorizontalOverflow(page);
  });
});
