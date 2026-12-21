import { test, expect } from '../fixtures/test';
import { API_URL, makeUser, registerViaApi } from '../fixtures/users';

/**
 * API-level tests using Playwright's request fixture: status codes,
 * auth rules and validation that are awkward to assert through the UI.
 * These complement (not duplicate) TaskFlow's own xUnit suite by
 * exercising the deployed HTTP surface end to end.
 */
test.describe('API contract', () => {
  test('register returns 201 with a token; duplicate email returns 409', async ({
    request,
  }) => {
    const user = makeUser('api-register');

    const created = await request.post(`${API_URL}/api/auth/register`, {
      data: user,
    });
    expect(created.status()).toBe(201);
    const body = await created.json();
    expect(body.email).toBe(user.email);
    expect(typeof body.token).toBe('string');
    expect(body.token.length).toBeGreaterThan(0);

    const duplicate = await request.post(`${API_URL}/api/auth/register`, {
      data: user,
    });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).message).toContain('already exists');
  });

  test('login rejects wrong password and unknown email identically (401)', async ({
    request,
  }) => {
    const user = makeUser('api-login');
    await registerViaApi(request, user);

    const wrongPassword = await request.post(`${API_URL}/api/auth/login`, {
      data: { email: user.email, password: 'wrong-password' },
    });
    expect(wrongPassword.status()).toBe(401);

    const unknownEmail = await request.post(`${API_URL}/api/auth/login`, {
      data: { email: makeUser('nobody').email, password: 'whatever-123' },
    });
    expect(unknownEmail.status()).toBe(401);

    // Same message either way: the API must not reveal which emails exist.
    expect((await wrongPassword.json()).message).toBe(
      (await unknownEmail.json()).message,
    );
  });

  test('task endpoints require authentication (401 without a token)', async ({
    request,
  }) => {
    expect((await request.get(`${API_URL}/api/tasks`)).status()).toBe(401);
    expect(
      (
        await request.post(`${API_URL}/api/tasks`, { data: { title: 'Nope' } })
      ).status(),
    ).toBe(401);
    expect((await request.get(`${API_URL}/api/tasks/1`)).status()).toBe(401);
  });

  test('validation rejects a short password and an empty task title (400)', async ({
    request,
    session,
  }) => {
    const shortPassword = await request.post(`${API_URL}/api/auth/register`, {
      data: { email: makeUser('shortpw').email, password: 'short' },
    });
    expect(shortPassword.status()).toBe(400);

    const emptyTitle = await request.post(`${API_URL}/api/tasks`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { title: '', status: 'Todo', priority: 'Medium' },
    });
    expect(emptyTitle.status()).toBe(400);

    const longTitle = await request.post(`${API_URL}/api/tasks`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { title: 'x'.repeat(201), status: 'Todo', priority: 'Medium' },
    });
    expect(longTitle.status()).toBe(400);
  });

  test('full task CRUD cycle over HTTP', async ({ request, session }) => {
    const auth = { Authorization: `Bearer ${session.token}` };

    const created = await request.post(`${API_URL}/api/tasks`, {
      headers: auth,
      data: { title: 'API task', status: 'Todo', priority: 'Medium' },
    });
    expect(created.status()).toBe(201);
    const task = await created.json();
    expect(task.title).toBe('API task');
    expect(task.status).toBe('Todo');

    const updated = await request.put(`${API_URL}/api/tasks/${task.id}`, {
      headers: auth,
      data: { title: 'API task (done)', status: 'Done', priority: 'High' },
    });
    expect(updated.status()).toBe(200);
    expect((await updated.json()).status).toBe('Done');

    const list = await request.get(`${API_URL}/api/tasks?status=Done`, {
      headers: auth,
    });
    expect(list.status()).toBe(200);
    const done = await list.json();
    expect(done.map((t: { id: number }) => t.id)).toContain(task.id);

    const deleted = await request.delete(`${API_URL}/api/tasks/${task.id}`, {
      headers: auth,
    });
    expect(deleted.status()).toBe(204);

    const gone = await request.get(`${API_URL}/api/tasks/${task.id}`, {
      headers: auth,
    });
    expect(gone.status()).toBe(404);
  });
});
