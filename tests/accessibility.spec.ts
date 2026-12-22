import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from '../fixtures/test';

/**
 * Accessibility checks with axe-core.
 *
 * Each screen is scanned against the WCAG 2.0/2.1 A and AA rule sets and
 * must come back with zero violations. The full axe result is attached to
 * the HTML report so a failure shows exactly which nodes broke which rule,
 * not just a count.
 */

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectNoAxeViolations(page: Page, screen: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  await test.info().attach(`axe-${screen}.json`, {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });

  // Summarise as "rule-id (impact): help" lines so the failure message is
  // readable without opening the attachment.
  const summary = results.violations.map(
    (v) => `${v.id} (${v.impact ?? 'unknown impact'}): ${v.help} [${v.nodes.length} node(s)]`,
  );
  expect(summary, `axe violations on ${screen}`).toEqual([]);
}

test.describe('accessibility (axe, WCAG 2.1 AA)', () => {
  test('sign-in screen has no axe violations', async ({ page, authPage }) => {
    await authPage.goto();
    await expectNoAxeViolations(page, 'sign-in');
  });

  test('registration screen has no axe violations', async ({ page, authPage }) => {
    await authPage.goto();
    await authPage.switchToRegister();
    await expectNoAxeViolations(page, 'registration');
  });

  test('empty task board has no axe violations', async ({ page, authedTasksPage }) => {
    await authedTasksPage.expectTaskCount(0);
    await expectNoAxeViolations(page, 'board-empty');
  });

  test('task board with a task card has no axe violations', async ({
    page,
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({
      title: 'Accessibility scan task',
      description: 'A card on the board for the axe scan.',
      priority: 'High',
    });
    await authedTasksPage.expectTaskInColumn('Accessibility scan task', 'To do');
    await expectNoAxeViolations(page, 'board-with-task');
  });
});
