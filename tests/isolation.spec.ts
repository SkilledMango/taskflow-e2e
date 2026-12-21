import { test, expect } from '../fixtures/test';
import { API_URL, createTaskViaApi, registerViaApi } from '../fixtures/users';
import { TasksPage } from '../pages/TasksPage';

/**
 * Per-user data isolation — the API's core promise: one user must never
 * see or touch another user's tasks (cross-user access returns 404,
 * not 403, so the API does not reveal that a task exists).
 */
test.describe('per-user isolation', () => {
  test("a second user sees an empty board, not the first user's tasks", async ({
    page,
    request,
    session,
    authedTasksPage,
  }) => {
    await createTaskViaApi(request, session.token, { title: 'Private to user A' });
    await authedTasksPage.goto();
    await authedTasksPage.expectTaskInColumn('Private to user A', 'To do');

    // Sign in as a different user in the same browser.
    const userB = await registerViaApi(request);
    await page.addInitScript(
      ([token, email]) => {
        localStorage.setItem('taskflow.token', token);
        localStorage.setItem('taskflow.email', email);
      },
      [userB.token, userB.email] as const,
    );
    const boardB = new TasksPage(page);
    await boardB.goto();

    await boardB.expectSignedInAs(userB.email);
    await boardB.expectTaskCount(0);
    await boardB.expectTaskAbsent('Private to user A');
  });

  test("the API hides another user's task behind 404", async ({ request, session }) => {
    const task = await createTaskViaApi(request, session.token, {
      title: 'Not yours',
    });
    const userB = await registerViaApi(request);
    const asB = { Authorization: `Bearer ${userB.token}` };

    const get = await request.get(`${API_URL}/api/tasks/${task.id}`, { headers: asB });
    expect(get.status()).toBe(404);

    const put = await request.put(`${API_URL}/api/tasks/${task.id}`, {
      headers: asB,
      data: { title: 'Hijacked', status: 'Done', priority: 'Low' },
    });
    expect(put.status()).toBe(404);

    const del = await request.delete(`${API_URL}/api/tasks/${task.id}`, {
      headers: asB,
    });
    expect(del.status()).toBe(404);

    // The owner's task is untouched.
    const ownerView = await request.get(`${API_URL}/api/tasks/${task.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(ownerView.ok()).toBeTruthy();
    expect((await ownerView.json()).title).toBe('Not yours');
  });
});
