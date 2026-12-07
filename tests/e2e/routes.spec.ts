import { expect, test } from '@playwright/test';
import { dialogNamed, pathOf } from './helpers.ts';

test('an unknown path redirects to Home', async ({ page }) => {
  await page.goto('/nowhere');
  await expect.poll(() => pathOf(page)).toBe('/');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an unknown project redirects to Projects', async ({ page }) => {
  await page.goto('/projects/not-a-project');
  await expect.poll(() => pathOf(page)).toBe('/projects');
  await expect(dialogNamed(page, 'Projects')).toBeVisible();
});

test('each destination has a shareable URL', async ({ page }) => {
  for (const [path, name] of [
    ['/skills', 'Skills'],
    ['/experience', 'Experience'],
    ['/projects', 'Projects'],
    ['/certifications', 'Certifications'],
    ['/contact', 'Contact'],
    ['/projects/agrichain', 'AgriChain'],
  ] as const) {
    await page.goto(path);
    await expect(dialogNamed(page, name)).toBeVisible();
  }
});

test('the HTML interface works without the 3D layer (it is the full fallback)', async ({
  page,
}) => {
  await page.route('**/SceneRoot-*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});
