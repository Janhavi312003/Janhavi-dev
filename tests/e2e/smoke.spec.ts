import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { HOME_TITLE, settled } from './helpers.ts';

test.describe('smoke test (production build)', () => {
  test('loads Home with its title, name and role', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(HOME_TITLE);
    await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeVisible();
    await expect(
      page.getByText('Full-Stack Developer × Web3 Builder', { exact: true }),
    ).toBeVisible();
  });

  test('has no automatically detectable accessibility violations at Home', async ({ page }) => {
    await page.goto('/');
    await settled(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
