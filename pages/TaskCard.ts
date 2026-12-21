import { expect, type Locator } from '@playwright/test';

export type TaskStatusLabel = 'To do' | 'In progress' | 'Done';
export type TaskPriorityLabel = 'Low' | 'Medium' | 'High';

/**
 * Component object for one task card on the board.
 * Wraps the card's actions: advance status, edit (inline form), delete.
 */
export class TaskCard {
  readonly title: Locator;
  readonly priorityBadge: Locator;
  readonly description: Locator;
  readonly dueDate: Locator;
  readonly advanceButton: Locator;
  readonly editButton: Locator;
  readonly deleteButton: Locator;

  // Inline edit form (visible only while editing).
  readonly editTitleInput: Locator;
  readonly editDescriptionInput: Locator;
  readonly editStatusSelect: Locator;
  readonly editPrioritySelect: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  constructor(readonly root: Locator) {
    this.title = root.getByRole('heading', { level: 3 });
    this.priorityBadge = root.locator('.badge');
    this.description = root.locator('p.description');
    this.dueDate = root.locator('p.due');
    // "Start" (Todo -> In progress) or "Mark done" (In progress -> Done).
    this.advanceButton = root.getByRole('button', { name: /^(Start|Mark done)$/ });
    this.editButton = root.getByRole('button', { name: 'Edit' });
    this.deleteButton = root.getByRole('button', { name: 'Delete' });

    const form = root.locator('form.task-form');
    this.editTitleInput = form.getByLabel('Title');
    this.editDescriptionInput = form.getByLabel('Description');
    this.editStatusSelect = form.getByLabel('Status');
    this.editPrioritySelect = form.getByLabel('Priority');
    this.saveButton = form.getByRole('button', { name: 'Save changes' });
    this.cancelButton = form.getByRole('button', { name: 'Cancel' });
  }

  async expectTitle(text: string): Promise<void> {
    await expect(this.title).toHaveText(text);
  }

  async expectPriority(priority: TaskPriorityLabel): Promise<void> {
    await expect(this.priorityBadge).toHaveText(priority);
  }

  /** Move the task one step forward (Start / Mark done). */
  async advance(): Promise<void> {
    await this.advanceButton.click();
  }

  /** Open the inline edit form and save new field values. */
  async edit(changes: {
    title?: string;
    description?: string;
    status?: TaskStatusLabel | 'Todo';
    priority?: TaskPriorityLabel;
  }): Promise<void> {
    await this.editButton.click();
    await expect(this.saveButton).toBeVisible();
    if (changes.title !== undefined) await this.editTitleInput.fill(changes.title);
    if (changes.description !== undefined) {
      await this.editDescriptionInput.fill(changes.description);
    }
    if (changes.status !== undefined) {
      await this.editStatusSelect.selectOption({ label: changes.status });
    }
    if (changes.priority !== undefined) {
      await this.editPrioritySelect.selectOption({ label: changes.priority });
    }
    await this.saveButton.click();
  }

  /** Open the edit form, change the title, then cancel without saving. */
  async editThenCancel(newTitle: string): Promise<void> {
    await this.editButton.click();
    await this.editTitleInput.fill(newTitle);
    await this.cancelButton.click();
  }

  /**
   * Delete the task. TaskFlow asks with a native confirm() dialog,
   * so register the dialog handler before clicking.
   */
  async delete(acceptConfirm = true): Promise<void> {
    const page = this.root.page();
    page.once('dialog', (dialog) =>
      acceptConfirm ? dialog.accept() : dialog.dismiss(),
    );
    await this.deleteButton.click();
  }
}
