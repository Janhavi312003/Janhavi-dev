import { expect, type Page } from '@playwright/test';

/**
 * Starts every history test from an unrelated page, so the final Back can
 * prove the app never consumes history that is not its own (ARCHITECTURE §6).
 */
export async function startFromUnrelatedPage(page: Page, path: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(path);
}

export async function expectLeftSite(page: Page): Promise<void> {
  await expect(page).toHaveURL('about:blank');
}

export function destinationNav(page: Page) {
  return page.getByRole('navigation', { name: 'Destinations' });
}

export function dialogNamed(page: Page, name: string) {
  return page.getByRole('dialog', { name, exact: true });
}

export async function openDestination(page: Page, name: string): Promise<void> {
  const control = destinationNav(page).getByRole('link', { name, exact: true });
  // During the opening a node may not be revealed yet; focusing its control
  // reveals it (INTERACTIONS §2), as it would for a keyboard visitor.
  await control.focus();
  await control.click();
  await expect(dialogNamed(page, name)).toBeVisible();
}

export function pathOf(page: Page): string {
  return new URL(page.url()).pathname;
}
