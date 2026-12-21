import { expect, type Locator, type Page } from '@playwright/test';
import type { TestUser } from '../fixtures/users';

/**
 * Page object for TaskFlow's sign-in / registration screen.
 *
 * Locators prefer roles and labels (what a user sees) over CSS classes,
 * so the suite survives styling changes.
 */
export class AuthPage {
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly switchModeButton: Locator;
  readonly errorMessage: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'TaskFlow' });
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');
    // The submit button reads "Sign in" or "Create account" depending on mode.
    this.submitButton = page.locator('form button[type="submit"]');
    this.switchModeButton = page.locator('.switch-mode button');
    this.errorMessage = page.locator('p.error');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await expect(this.heading).toBeVisible();
  }

  /** Switch the form from sign-in mode to registration mode. */
  async switchToRegister(): Promise<void> {
    await this.switchModeButton.click();
    await expect(this.submitButton).toHaveText('Create account');
  }

  /** Switch the form from registration mode back to sign-in mode. */
  async switchToLogin(): Promise<void> {
    await this.switchModeButton.click();
    await expect(this.submitButton).toHaveText('Sign in');
  }

  async fillCredentials(user: TestUser): Promise<void> {
    await this.emailInput.fill(user.email);
    await this.passwordInput.fill(user.password);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  /** Full UI registration flow (assumes the form starts in sign-in mode). */
  async register(user: TestUser): Promise<void> {
    await this.switchToRegister();
    await this.fillCredentials(user);
    await this.submit();
  }

  /** Full UI sign-in flow. */
  async login(user: TestUser): Promise<void> {
    await this.fillCredentials(user);
    await this.submit();
  }

  async expectError(text: string): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
    await expect(this.errorMessage).toContainText(text);
  }

  /** The auth screen is shown (i.e. the user is NOT on the board). */
  async expectVisible(): Promise<void> {
    await expect(this.heading).toBeVisible();
    await expect(this.emailInput).toBeVisible();
  }
}
