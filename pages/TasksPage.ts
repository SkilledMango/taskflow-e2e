import { expect, type Locator, type Page } from '@playwright/test';
import { TaskCard, type TaskPriorityLabel, type TaskStatusLabel } from './TaskCard';

/**
 * Page object for TaskFlow's task board: header, new-task form,
 * filters, and the three status columns (To do / In progress / Done).
 */
export class TasksPage {
  readonly userEmail: Locator;
  readonly signOutButton: Locator;
  readonly taskCount: Locator;
  readonly board: Locator;
  /** Board-level error banner (load/mutation failures), not the form error. */
  readonly errorMessage: Locator;

  // New-task form (scoped to its panel — the board has other Status/Priority selects).
  private readonly newTaskForm: Locator;
  readonly newTitleInput: Locator;
  readonly newDescriptionInput: Locator;
  readonly newStatusSelect: Locator;
  readonly newPrioritySelect: Locator;
  readonly newDueDateInput: Locator;
  readonly addTaskButton: Locator;

  // Filters.
  private readonly filtersPanel: Locator;
  readonly statusFilter: Locator;
  readonly priorityFilter: Locator;

  constructor(private readonly page: Page) {
    this.userEmail = page.locator('.user-email');
    this.signOutButton = page.getByRole('button', { name: 'Sign out' });
    this.taskCount = page.locator('.task-count');
    this.board = page.locator('.board');
    this.errorMessage = page.locator('p.error.panel');

    this.newTaskForm = page
      .locator('section.panel')
      .filter({ has: page.getByRole('heading', { name: 'New task' }) })
      .locator('form.task-form');
    this.newTitleInput = this.newTaskForm.getByLabel('Title');
    this.newDescriptionInput = this.newTaskForm.getByLabel('Description');
    this.newStatusSelect = this.newTaskForm.getByLabel('Status');
    this.newPrioritySelect = this.newTaskForm.getByLabel('Priority');
    this.newDueDateInput = this.newTaskForm.getByLabel('Due date');
    this.addTaskButton = this.newTaskForm.getByRole('button', { name: 'Add task' });

    this.filtersPanel = page.locator('section.filters');
    this.statusFilter = this.filtersPanel.getByLabel('Status');
    this.priorityFilter = this.filtersPanel.getByLabel('Priority');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.expectLoaded();
  }

  /** The board is shown for a signed-in user. */
  async expectLoaded(): Promise<void> {
    await expect(this.signOutButton).toBeVisible();
    await expect(this.board).toBeVisible();
  }

  async expectSignedInAs(email: string): Promise<void> {
    await expect(this.userEmail).toHaveText(email);
  }

  async signOut(): Promise<void> {
    await this.signOutButton.click();
  }

  /** Create a task through the new-task form. */
  async createTask(task: {
    title: string;
    description?: string;
    status?: TaskStatusLabel | 'Todo';
    priority?: TaskPriorityLabel;
    dueDate?: string; // yyyy-mm-dd
  }): Promise<void> {
    await this.newTitleInput.fill(task.title);
    if (task.description !== undefined) {
      await this.newDescriptionInput.fill(task.description);
    }
    if (task.status !== undefined) {
      await this.newStatusSelect.selectOption({ label: task.status });
    }
    if (task.priority !== undefined) {
      await this.newPrioritySelect.selectOption({ label: task.priority });
    }
    if (task.dueDate !== undefined) {
      await this.newDueDateInput.fill(task.dueDate);
    }
    await this.addTaskButton.click();
  }

  /** One board column by its visible label. */
  column(label: TaskStatusLabel): Locator {
    return this.page
      .locator('section.column')
      .filter({ has: this.page.getByRole('heading', { name: new RegExp(`^${label}`) }) });
  }

  /**
   * A task card anywhere on the board, found by its title.
   *
   * The card is bound by position, not by a title filter: while a card is
   * being edited its title heading is replaced by the edit form, so a
   * title-filtered locator would stop matching mid-edit.
   */
  async card(title: string): Promise<TaskCard> {
    await this.page
      .getByRole('heading', { name: title, level: 3 })
      .waitFor({ state: 'visible' });
    const cards = this.page.locator('article.task-card');
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      const heading = await cards
        .nth(i)
        .getByRole('heading', { level: 3 })
        .textContent();
      if (heading?.trim() === title) return new TaskCard(cards.nth(i));
    }
    throw new Error(`Task card not found on the board: ${title}`);
  }

  /** Assert a task is visible in the given column. */
  async expectTaskInColumn(title: string, column: TaskStatusLabel): Promise<void> {
    await expect(
      this.column(column).getByRole('heading', { name: title, level: 3 }),
    ).toBeVisible();
  }

  /** Assert a task is not on the board at all. */
  async expectTaskAbsent(title: string): Promise<void> {
    await expect(
      this.page.getByRole('heading', { name: title, level: 3 }),
    ).toHaveCount(0);
  }

  /** Assert the column shows its empty state. */
  async expectColumnEmpty(column: TaskStatusLabel): Promise<void> {
    await expect(this.column(column).getByText('Nothing here.')).toBeVisible();
  }

  /** Assert the header counter ("3 tasks" / "1 task"). */
  async expectTaskCount(count: number): Promise<void> {
    await expect(this.taskCount).toHaveText(`${count} task${count === 1 ? '' : 's'}`);
  }

  async filterByStatus(label: TaskStatusLabel | 'All'): Promise<void> {
    await this.statusFilter.selectOption({ label });
  }

  async filterByPriority(label: TaskPriorityLabel | 'All'): Promise<void> {
    await this.priorityFilter.selectOption({ label });
  }
}
