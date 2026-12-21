import { test } from '../fixtures/test';
import { createTaskViaApi } from '../fixtures/users';

/**
 * Board filters (status, priority, combined). Seed data is created
 * through the API so these tests exercise only the filtering behaviour.
 */
test.describe('board filters', () => {
  test.beforeEach(async ({ request, session, authedTasksPage }) => {
    await createTaskViaApi(request, session.token, {
      title: 'Todo high',
      status: 'Todo',
      priority: 'High',
    });
    await createTaskViaApi(request, session.token, {
      title: 'Todo low',
      status: 'Todo',
      priority: 'Low',
    });
    await createTaskViaApi(request, session.token, {
      title: 'Doing high',
      status: 'InProgress',
      priority: 'High',
    });
    await createTaskViaApi(request, session.token, {
      title: 'Done medium',
      status: 'Done',
      priority: 'Medium',
    });

    // Reload so the board shows the seeded tasks.
    await authedTasksPage.goto();
    await authedTasksPage.expectTaskCount(4);
  });

  test('filters by status', async ({ authedTasksPage }) => {
    await authedTasksPage.filterByStatus('To do');

    await authedTasksPage.expectTaskCount(2);
    await authedTasksPage.expectTaskInColumn('Todo high', 'To do');
    await authedTasksPage.expectTaskInColumn('Todo low', 'To do');
    await authedTasksPage.expectTaskAbsent('Doing high');
    await authedTasksPage.expectTaskAbsent('Done medium');
  });

  test('filters by priority', async ({ authedTasksPage }) => {
    await authedTasksPage.filterByPriority('High');

    await authedTasksPage.expectTaskCount(2);
    await authedTasksPage.expectTaskInColumn('Todo high', 'To do');
    await authedTasksPage.expectTaskInColumn('Doing high', 'In progress');
    await authedTasksPage.expectTaskAbsent('Todo low');
    await authedTasksPage.expectTaskAbsent('Done medium');
  });

  test('combines status and priority filters', async ({ authedTasksPage }) => {
    await authedTasksPage.filterByStatus('To do');
    await authedTasksPage.filterByPriority('Low');

    await authedTasksPage.expectTaskCount(1);
    await authedTasksPage.expectTaskInColumn('Todo low', 'To do');
    await authedTasksPage.expectTaskAbsent('Todo high');
  });

  test('shows empty columns when nothing matches, and resets with All', async ({
    authedTasksPage,
  }) => {
    await authedTasksPage.filterByStatus('Done');
    await authedTasksPage.filterByPriority('High');

    await authedTasksPage.expectTaskCount(0);
    await authedTasksPage.expectColumnEmpty('To do');
    await authedTasksPage.expectColumnEmpty('In progress');
    await authedTasksPage.expectColumnEmpty('Done');

    await authedTasksPage.filterByStatus('All');
    await authedTasksPage.filterByPriority('All');
    await authedTasksPage.expectTaskCount(4);
  });
});
