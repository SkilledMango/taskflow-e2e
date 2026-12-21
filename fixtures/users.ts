import type { APIRequestContext } from '@playwright/test';

/** Base URL of the TaskFlow API (the UI reaches it through the Vite proxy). */
export const API_URL = process.env.API_URL ?? 'http://localhost:5000';

export interface TestUser {
  email: string;
  password: string;
}

export interface AuthSession extends TestUser {
  token: string;
}

let counter = 0;

/**
 * A fresh, unique user per test. Unique emails keep tests independent and
 * parallel-safe: no shared accounts, no cleanup between tests.
 */
export function makeUser(prefix = 'e2e'): TestUser {
  counter += 1;
  const unique = `${Date.now().toString(36)}-${counter}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  return {
    email: `${prefix}-${unique}@example.com`,
    password: 'correct-horse-battery',
  };
}

/** Register a user through the API and return the session (fast path for UI tests). */
export async function registerViaApi(
  request: APIRequestContext,
  user: TestUser = makeUser(),
): Promise<AuthSession> {
  const response = await request.post(`${API_URL}/api/auth/register`, {
    data: { email: user.email, password: user.password },
  });
  if (!response.ok()) {
    throw new Error(
      `API register failed for ${user.email}: ${response.status()} ${await response.text()}`,
    );
  }
  const body = (await response.json()) as { token: string };
  return { ...user, token: body.token };
}

/** Create a task through the API; returns the created task (incl. its id). */
export async function createTaskViaApi(
  request: APIRequestContext,
  token: string,
  task: {
    title: string;
    description?: string | null;
    status?: 'Todo' | 'InProgress' | 'Done';
    priority?: 'Low' | 'Medium' | 'High';
    dueDate?: string | null;
  },
): Promise<{ id: number; title: string }> {
  const response = await request.post(`${API_URL}/api/tasks`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: task.title,
      description: task.description ?? null,
      status: task.status ?? 'Todo',
      priority: task.priority ?? 'Medium',
      dueDate: task.dueDate ?? null,
    },
  });
  if (!response.ok()) {
    throw new Error(
      `API create task failed: ${response.status()} ${await response.text()}`,
    );
  }
  return (await response.json()) as { id: number; title: string };
}
