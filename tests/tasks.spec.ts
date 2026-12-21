import { test, expect } from '../fixtures/test';

/**
 * Core task flows on the board: create, move across columns,
 * edit, cancel an edit, and delete (confirm accepted / dismissed).
 * Each test starts signed in as a fresh user with an empty board.
 */
test.describe('task board', () => {
  test('creates a task in To do and clears the form', async ({ authedTasksPage }) => {
    await authedTasksPage.createTask({ title: 'Write the E2E suite' });

    await authedTasksPage.expectTaskInColumn('Write the E2E suite', 'To do');
    await authedTasksPage.expectTaskCount(1);
    await (await authedTasksPage.card('Write the E2E suite')).expectPriority('Medium');

    // The new-task form resets after a successful create.
    await expect(authedTasksPage.newTitleInput).toHaveValue('');
  });

  test('creates a task with description, priority, status and due date', async ({
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({
      title: 'Ship the release',
      description: 'Tag v1.0 and publish the notes',
      status: 'Done',
      priority: 'High',
      dueDate: '2026-12-31',
    });

    await authedTasksPage.expectTaskInColumn('Ship the release', 'Done');
    const card = await authedTasksPage.card('Ship the release');
    await card.expectPriority('High');
    await expect(card.description).toHaveText('Tag v1.0 and publish the notes');
    await expect(card.dueDate).toContainText('Due');
    await expect(card.dueDate).toContainText('2026');
  });

  test('moves a task To do -> In progress -> Done', async ({ authedTasksPage }) => {
    await authedTasksPage.createTask({ title: 'Move me' });
    await authedTasksPage.expectTaskInColumn('Move me', 'To do');

    await (await authedTasksPage.card('Move me')).advance(); // "Start"
    await authedTasksPage.expectTaskInColumn('Move me', 'In progress');
    await authedTasksPage.expectColumnEmpty('To do');

    await (await authedTasksPage.card('Move me')).advance(); // "Mark done"
    await authedTasksPage.expectTaskInColumn('Move me', 'Done');
    await authedTasksPage.expectColumnEmpty('In progress');

    // A Done task has no further advance action.
    const doneCard = await authedTasksPage.card('Move me');
    await expect(doneCard.advanceButton).toHaveCount(0);
  });

  test('edits a task title, priority and status', async ({ authedTasksPage }) => {
    await authedTasksPage.createTask({ title: 'Draft title', priority: 'Low' });

    await (await authedTasksPage.card('Draft title')).edit({
      title: 'Final title',
      priority: 'High',
      status: 'In progress',
    });

    await authedTasksPage.expectTaskAbsent('Draft title');
    await authedTasksPage.expectTaskInColumn('Final title', 'In progress');
    await (await authedTasksPage.card('Final title')).expectPriority('High');
    await authedTasksPage.expectTaskCount(1);
  });

  test('cancelling an edit leaves the task unchanged', async ({ authedTasksPage }) => {
    await authedTasksPage.createTask({ title: 'Keep this title' });

    await (await authedTasksPage.card('Keep this title')).editThenCancel('Changed my mind');

    await authedTasksPage.expectTaskInColumn('Keep this title', 'To do');
    await authedTasksPage.expectTaskAbsent('Changed my mind');
  });

  test('deletes a task after confirming', async ({ authedTasksPage }) => {
    await authedTasksPage.createTask({ title: 'Delete me' });
    await authedTasksPage.expectTaskCount(1);

    await (await authedTasksPage.card('Delete me')).delete(true);

    await authedTasksPage.expectTaskAbsent('Delete me');
    await authedTasksPage.expectTaskCount(0);
    await authedTasksPage.expectColumnEmpty('To do');
  });

  test('dismissing the delete confirmation keeps the task', async ({
    authedTasksPage,
  }) => {
    await authedTasksPage.createTask({ title: 'Survivor' });

    await (await authedTasksPage.card('Survivor')).delete(false);

    await authedTasksPage.expectTaskInColumn('Survivor', 'To do');
    await authedTasksPage.expectTaskCount(1);
  });
});
