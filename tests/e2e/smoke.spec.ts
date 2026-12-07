import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 0 smoke test (production build)', () => {
  test('loads the page with the expected title and heading', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Janhavi Sonurkar — Software Engineer');
    await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeVisible();
  });

  test('has no automatically detectable accessibility violations', async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
